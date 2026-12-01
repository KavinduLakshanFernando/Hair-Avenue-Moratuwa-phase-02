import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  InventoryMovementType,
  InvoicePaymentStatus,
  InvoiceStatus,
  Prisma,
  ProductType,
  RetailUnitLifecycle,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { assertLifecycleTransition } from '@/modules/retail-units/utils/retail-unit-lifecycle.util';
import {
  aggregateUnitStockCounts,
  isInPhysicalCustody,
} from '@/modules/retail-units/utils/retail-unit-stock-metrics.util';
import {
  assertLegacyQuantityMutationAllowed,
  usesSerializedStockAuthority,
} from '@/modules/retail-units/utils/product-serialization.util';

export interface ResolvedSerializedProductLine {
  productId: string;
  productSku: string;
  productName: string;
  retailInventoryUnitId: string;
  unitBarcode: string;
  unitPrice: Prisma.Decimal;
  purchaseCostSnapshot: Prisma.Decimal | null;
  quantity: number;
  lineTotal: Prisma.Decimal;
  sequenceOrder: number;
}

export interface ResolvedLegacyProductLine {
  productId: string;
  productSku: string;
  productName: string;
  retailInventoryUnitId: null;
  unitBarcode: null;
  unitPrice: Prisma.Decimal;
  purchaseCostSnapshot: null;
  quantity: number;
  lineTotal: Prisma.Decimal;
  sequenceOrder: number;
}

export type ResolvedProductLine = ResolvedSerializedProductLine | ResolvedLegacyProductLine;

@Injectable()
export class SerializedRetailCheckoutService {
  private readonly logger = new Logger(SerializedRetailCheckoutService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private async generateInventoryMovementNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('inventory_movement_number_seq')::text as nextval
    `;
    const seq = Array.isArray(result) && result[0]?.nextval ? result[0].nextval : '1';
    return `MOV-${seq.padStart(5, '0')}`;
  }

  private async recomputeProductStockCache(tx: Prisma.TransactionClient, productId: string): Promise<void> {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { isActive: true, currentStock: true },
    });
    if (!product) return;

    const units = await tx.retailInventoryUnit.findMany({
      where: { productId },
      select: { lifecycle: true, expiryDate: true, inventoryType: true },
    });

    if (units.length === 0) return;

    const counts = aggregateUnitStockCounts(units, product.isActive);
    let retailStock = 0;
    let dayToDayStock = 0;
    let colorLabStock = 0;
    for (const u of units) {
      if (isInPhysicalCustody(u.lifecycle)) {
        if (u.inventoryType === 'DAY_TO_DAY') dayToDayStock += 1;
        else if (u.inventoryType === 'COLOR_LAB') colorLabStock += 1;
        else retailStock += 1;
      }
    }

    await tx.product.update({
      where: { id: productId },
      data: {
        currentStock: counts.physicalOnHand,
        retailStock,
        dayToDayStock,
        colorLabStock,
      },
    });
  }

  async resolveProductLines(
    tx: Prisma.TransactionClient,
    rawLines: Array<{
      productId?: string;
      retailInventoryUnitId?: string;
      quantity?: number;
      unitPrice?: number;
    }>,
    invoiceId: string | null,
    options?: { enforceStock?: boolean },
  ): Promise<{ linesToCreate: ResolvedProductLine[]; subtotal: Prisma.Decimal }> {
    if (!rawLines?.length) {
      return { linesToCreate: [], subtotal: new Prisma.Decimal(0) };
    }

    const seenUnitIds = new Set<string>();
    const linesToCreate: ResolvedProductLine[] = [];
    let subtotal = new Prisma.Decimal(0);

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];

      if (line.retailInventoryUnitId) {
        if (seenUnitIds.has(line.retailInventoryUnitId)) {
          throw new BadRequestException(`Product line ${i + 1}: Duplicate retail unit on invoice`);
        }
        seenUnitIds.add(line.retailInventoryUnitId);

        const unit = await tx.retailInventoryUnit.findUnique({
          where: { id: line.retailInventoryUnitId },
          include: { product: true },
        });
        if (!unit) {
          throw new NotFoundException(`Product line ${i + 1}: Retail unit not found`);
        }
        if (line.productId && line.productId !== unit.productId) {
          throw new BadRequestException(
            `Product line ${i + 1}: Scanned unit does not belong to product ${line.productId}`,
          );
        }
        if (!unit.product.isActive || unit.product.productType !== ProductType.RETAIL) {
          throw new BadRequestException(`Product line ${i + 1}: Product is not sellable`);
        }

        const sellable =
          unit.lifecycle === RetailUnitLifecycle.VERIFIED_AVAILABLE ||
          (unit.lifecycle === RetailUnitLifecycle.RESERVED &&
            invoiceId &&
            unit.reservedInvoiceId === invoiceId);

        if (!sellable) {
          throw new BadRequestException(
            `Product line ${i + 1}: Unit ${unit.unitBarcode} is not available for sale (status: ${unit.lifecycle})`,
          );
        }
        if (unit.expiryDate && unit.expiryDate < new Date()) {
          throw new BadRequestException(`Product line ${i + 1}: Unit is past expiry`);
        }

        if (line.quantity && line.quantity !== 1) {
          throw new BadRequestException(
            `Product line ${i + 1}: Serialized units must have quantity 1 per barcode scan`,
          );
        }

        const unitPrice =
          line.unitPrice !== undefined && line.unitPrice !== null
            ? new Prisma.Decimal(line.unitPrice)
            : new Prisma.Decimal(unit.product.sellingPrice);
        const lineTotal = unitPrice;
        subtotal = subtotal.add(lineTotal);

        linesToCreate.push({
          productId: unit.productId,
          productSku: unit.product.sku,
          productName: unit.product.name,
          retailInventoryUnitId: unit.id,
          unitBarcode: unit.unitBarcode,
          unitPrice,
          purchaseCostSnapshot: unit.purchaseCostSnapshot,
          quantity: 1,
          lineTotal,
          sequenceOrder: i + 1,
        });
        continue;
      }

      if (!line.productId) {
        throw new BadRequestException(
          `Product line ${i + 1}: Either productId or retailInventoryUnitId is required`,
        );
      }
      const qty = line.quantity ?? 1;
      if (qty < 1) {
        throw new BadRequestException(`Product line ${i + 1}: Quantity must be at least 1`);
      }

      const product = await tx.product.findUnique({ where: { id: line.productId } });
      if (!product) {
        throw new NotFoundException(`Product line ${i + 1}: Product not found`);
      }
      if (!product.isActive || product.productType !== ProductType.RETAIL) {
        throw new BadRequestException(`Product line ${i + 1}: Product is not sellable`);
      }

      const retailUnitCount = await tx.retailInventoryUnit.count({ where: { productId: product.id } });
      try {
        assertLegacyQuantityMutationAllowed(product.productType, product.serializationMode, retailUnitCount);
      } catch {
        throw new BadRequestException(
          `Product line ${i + 1}: '${product.name}' requires unit barcode scans — add each physical unit separately`,
        );
      }

      if (options?.enforceStock && product.currentStock < qty) {
        throw new BadRequestException(
          `Product line ${i + 1}: Insufficient stock for '${product.name}' (${product.sku})`,
        );
      }

      const unitPrice =
        line.unitPrice !== undefined && line.unitPrice !== null
          ? new Prisma.Decimal(line.unitPrice)
          : new Prisma.Decimal(product.sellingPrice);
      const lineTotal = unitPrice.mul(qty);
      subtotal = subtotal.add(lineTotal);

      linesToCreate.push({
        productId: product.id,
        productSku: product.sku,
        productName: product.name,
        retailInventoryUnitId: null,
        unitBarcode: null,
        unitPrice,
        purchaseCostSnapshot: null,
        quantity: qty,
        lineTotal,
        sequenceOrder: i + 1,
      });
    }

    return { linesToCreate, subtotal };
  }

  async syncUnitReservations(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    desiredUnitIds: string[],
    actorId: string,
  ): Promise<void> {
    const uniqueDesired = Array.from(new Set(desiredUnitIds));

    const currentlyReserved = await tx.retailInventoryUnit.findMany({
      where: { reservedInvoiceId: invoiceId },
      select: { id: true },
    });
    const currentSet = new Set(currentlyReserved.map((u) => u.id));
    const desiredSet = new Set(uniqueDesired);

    for (const unitId of currentSet) {
      if (!desiredSet.has(unitId)) {
        await this.releaseUnitReservation(tx, unitId, invoiceId, actorId, 'Removed from invoice draft');
      }
    }

    let reserved = 0;
    let released = 0;

    for (const unitId of currentSet) {
      if (!desiredSet.has(unitId)) {
        released += 1;
      }
    }

    for (const unitId of desiredSet) {
      if (currentSet.has(unitId)) continue;
      await this.reserveUnitForInvoice(tx, unitId, invoiceId, actorId);
      reserved += 1;
    }

    if (reserved > 0 || released > 0) {
      await this.auditReservationChange(actorId, invoiceId, 'RETAIL_UNIT_RESERVATIONS_SYNCED', {
        reserved,
        released,
        unitCount: uniqueDesired.length,
      });
    }
  }

  private async reserveUnitForInvoice(
    tx: Prisma.TransactionClient,
    unitId: string,
    invoiceId: string,
    actorId: string,
  ): Promise<void> {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', `retail_unit_${unitId}`);

    const unit = await tx.retailInventoryUnit.findUnique({ where: { id: unitId } });
    if (!unit) throw new NotFoundException(`Unit ${unitId} not found`);

    if (
      unit.reservedInvoiceId &&
      unit.reservedInvoiceId !== invoiceId &&
      unit.lifecycle === RetailUnitLifecycle.RESERVED
    ) {
      throw new BadRequestException(`Unit ${unit.unitBarcode} is reserved on another checkout`);
    }

    if (unit.lifecycle === RetailUnitLifecycle.RESERVED && unit.reservedInvoiceId === invoiceId) {
      return;
    }

    if (unit.lifecycle !== RetailUnitLifecycle.VERIFIED_AVAILABLE) {
      throw new BadRequestException(
        `Unit ${unit.unitBarcode} cannot be reserved (status: ${unit.lifecycle})`,
      );
    }

    assertLifecycleTransition(unit.lifecycle, RetailUnitLifecycle.RESERVED);

    await tx.retailInventoryUnit.update({
      where: { id: unitId },
      data: {
        lifecycle: RetailUnitLifecycle.RESERVED,
        reservedInvoiceId: invoiceId,
      },
    });

    await tx.retailUnitStatusHistory.create({
      data: {
        unitId,
        fromLifecycle: unit.lifecycle,
        toLifecycle: RetailUnitLifecycle.RESERVED,
        reason: `POS reserve for invoice ${invoiceId}`,
        actorId,
      },
    });

    await this.recomputeProductStockCache(tx, unit.productId);
  }

  private async releaseUnitReservation(
    tx: Prisma.TransactionClient,
    unitId: string,
    invoiceId: string,
    actorId: string,
    reason: string,
  ): Promise<void> {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', `retail_unit_${unitId}`);

    const unit = await tx.retailInventoryUnit.findUnique({ where: { id: unitId } });
    if (!unit) return;

    if (unit.lifecycle === RetailUnitLifecycle.SOLD) {
      throw new BadRequestException(`Unit ${unit.unitBarcode} is already sold and cannot be released`);
    }

    if (
      unit.lifecycle !== RetailUnitLifecycle.RESERVED ||
      (unit.reservedInvoiceId && unit.reservedInvoiceId !== invoiceId)
    ) {
      return;
    }

    assertLifecycleTransition(unit.lifecycle, RetailUnitLifecycle.VERIFIED_AVAILABLE);

    await tx.retailInventoryUnit.update({
      where: { id: unitId },
      data: {
        lifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE,
        reservedInvoiceId: null,
      },
    });

    await tx.retailUnitStatusHistory.create({
      data: {
        unitId,
        fromLifecycle: unit.lifecycle,
        toLifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE,
        reason,
        actorId,
      },
    });

    await this.recomputeProductStockCache(tx, unit.productId);
  }

  /**
   * Payment cannot proceed unless every serialized line is RESERVED on this invoice.
   */
  async assertSerializedUnitsReservedForInvoice(
    tx: Prisma.TransactionClient,
    invoiceId: string,
  ): Promise<void> {
    const lines = await tx.invoiceProductLine.findMany({
      where: { invoiceId },
      select: { id: true, productName: true, retailInventoryUnitId: true, unitBarcode: true },
    });

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.retailInventoryUnitId) continue;

      const unit = await tx.retailInventoryUnit.findUnique({
        where: { id: line.retailInventoryUnitId },
        select: { id: true, unitBarcode: true, lifecycle: true, reservedInvoiceId: true },
      });

      if (!unit) {
        throw new BadRequestException(
          `Product line ${i + 1}: Retail unit for '${line.productName}' was not found. Re-scan the item.`,
        );
      }
      if (
        unit.lifecycle !== RetailUnitLifecycle.RESERVED ||
        unit.reservedInvoiceId !== invoiceId
      ) {
        throw new BadRequestException(
          `Product line ${i + 1}: Unit ${unit.unitBarcode || line.unitBarcode} is not reserved for this checkout. Remove it from the cart and scan again.`,
        );
      }
    }
  }

  async releaseAllReservationsForInvoice(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    actorId: string,
    reason: string,
  ): Promise<void> {
    const units = await tx.retailInventoryUnit.findMany({
      where: { reservedInvoiceId: invoiceId, lifecycle: RetailUnitLifecycle.RESERVED },
      select: { id: true },
    });
    for (const u of units) {
      await this.releaseUnitReservation(tx, u.id, invoiceId, actorId, reason);
    }
  }

  /**
   * When invoice becomes PAID, mark serialized units SOLD and post legacy qty movements.
   */
  async finalizeRetailOnInvoicePaid(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    actorId: string,
  ): Promise<void> {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: { productLines: true },
    });
    if (!invoice || invoice.status !== InvoiceStatus.ISSUED) return;
    if (invoice.paymentStatus !== InvoicePaymentStatus.PAID) return;

    const legacyQtyByProduct = new Map<string, number>();

    for (const line of invoice.productLines) {
      if (line.retailInventoryUnitId) {
        await this.finalizeSerializedUnitLine(tx, invoice, line, actorId);
      } else {
        legacyQtyByProduct.set(
          line.productId,
          (legacyQtyByProduct.get(line.productId) ?? 0) + line.quantity,
        );
      }
    }

    for (const [productId, quantity] of legacyQtyByProduct) {
      await this.postLegacyQuantitySale(tx, invoice, productId, quantity, actorId);
    }
  }

  private async finalizeSerializedUnitLine(
    tx: Prisma.TransactionClient,
    invoice: { id: string; invoiceNumber: string },
    line: {
      id: string;
      retailInventoryUnitId: string | null;
      productId: string;
      purchaseCostSnapshot: Prisma.Decimal | null;
    },
    actorId: string,
  ): Promise<void> {
    if (!line.retailInventoryUnitId) return;

    await tx.$executeRawUnsafe(
      'SELECT pg_advisory_xact_lock(hashtext($1))',
      `retail_unit_${line.retailInventoryUnitId}`,
    );

    const unit = await tx.retailInventoryUnit.findUnique({ where: { id: line.retailInventoryUnitId } });
    if (!unit) {
      throw new NotFoundException(`Retail unit ${line.retailInventoryUnitId} missing at payment finalization`);
    }

    if (unit.lifecycle === RetailUnitLifecycle.SOLD) {
      return;
    }

    if (unit.lifecycle !== RetailUnitLifecycle.RESERVED || unit.reservedInvoiceId !== invoice.id) {
      throw new BadRequestException(
        `Unit ${unit.unitBarcode} is not reserved for invoice ${invoice.invoiceNumber}`,
      );
    }

    assertLifecycleTransition(unit.lifecycle, RetailUnitLifecycle.SOLD);

    const balanceBefore = (
      await tx.product.findUnique({ where: { id: unit.productId }, select: { currentStock: true } })
    )?.currentStock ?? 0;

    await tx.retailInventoryUnit.update({
      where: { id: unit.id },
      data: {
        lifecycle: RetailUnitLifecycle.SOLD,
        reservedInvoiceId: null,
      },
    });

    await tx.retailUnitStatusHistory.create({
      data: {
        unitId: unit.id,
        fromLifecycle: unit.lifecycle,
        toLifecycle: RetailUnitLifecycle.SOLD,
        reason: `Sold on paid invoice ${invoice.invoiceNumber}`,
        actorId,
      },
    });

    const balanceAfter = Math.max(0, balanceBefore - 1);
    const movementNumber = await this.generateInventoryMovementNumber(tx);
    await tx.inventoryMovement.create({
      data: {
        movementNumber,
        productId: unit.productId,
        movementType: InventoryMovementType.RETAIL_SALE,
        quantity: 1,
        quantityDelta: -1,
        balanceBefore,
        balanceAfter,
        sourceType: 'POS_INVOICE',
        sourceReference: invoice.invoiceNumber,
        unitCost: line.purchaseCostSnapshot ?? unit.purchaseCostSnapshot,
        reason: `Serialized unit ${unit.unitBarcode} sold on invoice ${invoice.invoiceNumber}`,
        operatorId: actorId,
        idempotencyKey: `retail_unit_sale_${invoice.id}_${unit.id}`,
      },
    });

    await this.recomputeProductStockCache(tx, unit.productId);
  }

  private async postLegacyQuantitySale(
    tx: Prisma.TransactionClient,
    invoice: { id: string; invoiceNumber: string },
    productId: string,
    quantity: number,
    actorId: string,
  ): Promise<void> {
    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', `product_stock_${productId}`);

    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product) return;

    const unitCount = await tx.retailInventoryUnit.count({ where: { productId } });
    if (usesSerializedStockAuthority(product.productType, product.serializationMode, unitCount)) {
      return;
    }

    const existing = await tx.inventoryMovement.findFirst({
      where: { idempotencyKey: `retail_sale_${invoice.id}_${productId}` },
    });
    if (existing) return;

    const balanceBefore = product.currentStock;
    const balanceAfter = balanceBefore - quantity;
    if (balanceAfter < 0) {
      throw new BadRequestException(`Insufficient stock for ${product.name} at payment finalization`);
    }

    const movementNumber = await this.generateInventoryMovementNumber(tx);
    await tx.inventoryMovement.create({
      data: {
        movementNumber,
        productId: product.id,
        movementType: InventoryMovementType.RETAIL_SALE,
        quantity,
        quantityDelta: -quantity,
        balanceBefore,
        balanceAfter,
        sourceType: 'POS_INVOICE',
        sourceReference: invoice.invoiceNumber,
        reason: `Retail sale on invoice ${invoice.invoiceNumber}`,
        operatorId: actorId,
        idempotencyKey: `retail_sale_${invoice.id}_${product.id}`,
      },
    });

    await tx.product.update({
      where: { id: product.id },
      data: {
        currentStock: balanceAfter,
        retailStock: Math.max(0, (product.retailStock ?? balanceBefore) - quantity),
      },
    });
  }

  async auditReservationChange(
    actorId: string,
    invoiceId: string,
    action: string,
    details: Record<string, unknown>,
  ): Promise<void> {
    await this.auditService.logEvent({
      action,
      status: 'SUCCESS',
      actorId,
      targetId: invoiceId,
      targetType: 'INVOICE',
      details,
    });
  }
}