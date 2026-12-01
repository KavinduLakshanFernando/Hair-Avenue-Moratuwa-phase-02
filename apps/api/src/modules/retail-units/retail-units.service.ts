import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InvoicePaymentStatus, Prisma, ProductType, RetailUnitLifecycle } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { RetailConfigService } from '@/config/retail.config';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import {
  MintRetailUnitsDto,
  MintRetailUnitsResponseDto,
  ProductUnitStockMetricsDto,
  RetailUnitResponseDto,
  TransitionRetailUnitDto,
} from './dto/retail-unit.dto';
import { normalizeUnitBarcodeLookup } from './utils/retail-unit-code.util';
import { mintRetailUnitsInTransaction } from './utils/retail-unit-mint.util';
import { assertLifecycleTransition } from './utils/retail-unit-lifecycle.util';
import { aggregateUnitStockCounts, isInPhysicalCustody } from './utils/retail-unit-stock-metrics.util';

@Injectable()
export class RetailUnitsService {
  private readonly logger = new Logger(RetailUnitsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly retailConfig: RetailConfigService,
  ) {}

  private mapUnit(row: any, canViewCost = true): RetailUnitResponseDto {
    let sourceType = 'MANUAL';
    let sourceReference: string | null = null;
    if (row.openingStockEntry) {
      sourceType = 'OPENING_STOCK';
      sourceReference = row.openingStockEntry.entryNumber;
    } else if (row.quickReceiveEntry) {
      sourceType = 'QUICK_RECEIVE';
      sourceReference = row.quickReceiveEntry.receiveNumber;
    } else if (row.migrationBatch) {
      sourceType = 'MIGRATION';
      sourceReference = row.migrationBatch.batchNumber;
    }

    return {
      id: row.id,
      unitCode: row.unitCode,
      unitBarcode: row.unitBarcode,
      unitSequence: row.unitSequence != null ? Number(row.unitSequence) : undefined,
      barcodeFormat: row.barcodeFormat,
      productId: row.productId,
      productName: row.product?.name,
      productSku: row.product?.sku,
      sellingPrice: row.product?.sellingPrice != null ? Number(row.product.sellingPrice) : undefined,
      variantName: row.product?.variantName ?? null,
      categoryName: row.product?.category?.name ?? null,
      categoryCode: row.product?.category?.categoryCode ?? null,
      brandName: row.product?.retailBrand?.name ?? row.product?.brand ?? null,
      brandCode: row.product?.retailBrand?.brandCode ?? null,
      sourceType,
      sourceReference,
      lifecycle: row.lifecycle,
      verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
      verifiedByName: row.verifiedBy?.username ?? null,
      purchaseCostSnapshot:
        canViewCost && row.purchaseCostSnapshot !== null && row.purchaseCostSnapshot !== undefined
          ? Number(row.purchaseCostSnapshot)
          : null,
      expiryDate: row.expiryDate ? row.expiryDate.toISOString().slice(0, 10) : null,
      batchCode: row.batchCode,
      history: row.history
        ? row.history.map((h: any) => ({
            id: h.id,
            fromLifecycle: h.fromLifecycle,
            toLifecycle: h.toLifecycle,
            reason: h.reason,
            actorName: h.actor?.username ?? 'System',
            createdAt: h.createdAt.toISOString(),
          }))
        : undefined,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async findById(id: string, canViewCost = true): Promise<RetailUnitResponseDto> {
    const unit = await this.prisma.retailInventoryUnit.findUnique({
      where: { id },
      include: {
        product: {
          include: {
            category: true,
            retailBrand: true,
          },
        },
        openingStockEntry: true,
        quickReceiveEntry: true,
        migrationBatch: true,
        verifiedBy: { select: { id: true, username: true } },
        history: {
          include: { actor: { select: { username: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!unit) {
      throw new NotFoundException(`Unit with ID ${id} not found`);
    }
    return this.mapUnit(unit, canViewCost);
  }

  async lookupByBarcode(barcode: string): Promise<RetailUnitResponseDto> {
    const normalized = normalizeUnitBarcodeLookup(barcode);
    if (!normalized) {
      throw new BadRequestException('Barcode is required');
    }

    const unit = await this.prisma.retailInventoryUnit.findFirst({
      where: {
        OR: [{ unitBarcode: normalized }, { unitCode: normalized }],
      },
      include: {
        product: {
          include: {
            category: true,
            retailBrand: true,
          },
        },
        openingStockEntry: true,
        quickReceiveEntry: true,
        migrationBatch: true,
        verifiedBy: { select: { id: true, username: true } },
      },
    });

    if (!unit) {
      throw new NotFoundException(`No retail unit found for barcode ${normalized}`);
    }

    if (unit.lifecycle === RetailUnitLifecycle.SOLD) {
      throw new BadRequestException(
        `Unit ${unit.unitBarcode} is already sold and cannot be added to a new sale.`,
      );
    }

    if (unit.lifecycle === RetailUnitLifecycle.RESERVED) {
      const heldOn = unit.reservedInvoiceId
        ? await this.prisma.invoice.findUnique({
            where: { id: unit.reservedInvoiceId },
            select: { invoiceNumber: true, paymentStatus: true, status: true },
          })
        : null;
      if (heldOn?.paymentStatus === InvoicePaymentStatus.PAID) {
        throw new BadRequestException(
          `Unit ${unit.unitBarcode} was sold on paid invoice ${heldOn.invoiceNumber}. Run retail sale finalization on that invoice if stock still shows reserved.`,
        );
      }
      const ref = heldOn?.invoiceNumber ? `invoice ${heldOn.invoiceNumber}` : 'another checkout';
      throw new BadRequestException(
        `Unit ${unit.unitBarcode} is reserved on ${ref} and cannot be sold again.`,
      );
    }

    if (unit.lifecycle !== RetailUnitLifecycle.VERIFIED_AVAILABLE) {
      throw new BadRequestException(
        `Unit ${unit.unitBarcode} is not sellable (status: ${unit.lifecycle}).`,
      );
    }

    return this.mapUnit(unit);
  }

  async getProductMetrics(productId: string): Promise<ProductUnitStockMetricsDto> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, isActive: true, currentStock: true, productType: true },
    });
    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }

    const units = await this.prisma.retailInventoryUnit.findMany({
      where: { productId },
      select: { lifecycle: true, expiryDate: true },
    });

    const usesSerializedUnits = units.length > 0;
    const counts = aggregateUnitStockCounts(units, product.isActive);

    return {
      productId: product.id,
      physicalOnHand: usesSerializedUnits ? counts.physicalOnHand : product.currentStock,
      availableStock: usesSerializedUnits ? counts.availableStock : 0,
      reservedStock: counts.reservedStock,
      unverifiedStock: counts.unverifiedStock,
      quarantinedStock: counts.quarantinedStock,
      currentStockCache: product.currentStock,
      usesSerializedUnits,
    };
  }

  async recomputeProductStockCache(tx: Prisma.TransactionClient, productId: string): Promise<number> {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { isActive: true },
    });
    if (!product) return 0;

    const units = await tx.retailInventoryUnit.findMany({
      where: { productId },
      select: { lifecycle: true, expiryDate: true, inventoryType: true },
    });

    if (units.length === 0) {
      return (await tx.product.findUnique({ where: { id: productId }, select: { currentStock: true } }))
        ?.currentStock ?? 0;
    }

    const counts = aggregateUnitStockCounts(units, product.isActive);
    let retailStock = 0;
    let dayToDayStock = 0;
    let colorLabStock = 0;

    for (const u of units) {
      if (isInPhysicalCustody(u.lifecycle)) {
        if (u.inventoryType === 'DAY_TO_DAY') {
          dayToDayStock += 1;
        } else if (u.inventoryType === 'COLOR_LAB') {
          colorLabStock += 1;
        } else {
          retailStock += 1;
        }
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
    return counts.physicalOnHand;
  }

  async mintUnits(dto: MintRetailUnitsDto, user: CurrentUserDto): Promise<MintRetailUnitsResponseDto> {
    if (!this.retailConfig.isSerializedInventoryEnabled()) {
      throw new ForbiddenException(
        'Serialized retail inventory is disabled (RETAIL_SERIALIZED_INVENTORY_ENABLED).',
      );
    }
    if (!this.retailConfig.allowDirectRetailUnitMint()) {
      throw new ForbiddenException(
        'Direct unit mint is disabled. Use Opening Stock Entries or Legacy Stock Migration workflows.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', `product_stock_${dto.productId}`);

      const product = await tx.product.findUnique({ where: { id: dto.productId } });
      if (!product) {
        throw new NotFoundException(`Product ${dto.productId} not found`);
      }
      if (product.productType !== ProductType.RETAIL) {
        throw new BadRequestException('Only RETAIL products may receive serialized units');
      }

      const created: RetailUnitResponseDto[] = [];
      const cost =
        dto.unitCost !== undefined
          ? new Prisma.Decimal(dto.unitCost.toFixed(2))
          : product.costPrice;

      const minted = await mintRetailUnitsInTransaction(tx, {
        productId: dto.productId,
        quantity: dto.quantity,
        purchaseCostSnapshot: cost,
        batchCode: dto.batchCode,
        reason: dto.reason,
        actorId: user.id,
      });
      const rows = await tx.retailInventoryUnit.findMany({
        where: { id: { in: minted.unitIds } },
      });
      created.push(...rows.map((r) => this.mapUnit(r)));

      await tx.product.update({
        where: { id: dto.productId },
        data: { serializationMode: 'SERIALIZED' },
      });

      const cache = await this.recomputeProductStockCache(tx, dto.productId);
      const metrics = await this.getProductMetrics(dto.productId);
      metrics.currentStockCache = cache;

      this.logger.log(
        `Minted ${created.length} units for product ${product.sku} by ${user.username}: ${dto.reason}`,
      );

      return { units: created, metrics };
    });
  }

  async transitionUnit(
    unitId: string,
    dto: TransitionRetailUnitDto,
    user: CurrentUserDto,
  ): Promise<RetailUnitResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const unit = await tx.retailInventoryUnit.findUnique({ where: { id: unitId } });
      if (!unit) {
        throw new NotFoundException(`Unit ${unitId} not found`);
      }

      try {
        assertLifecycleTransition(unit.lifecycle, dto.toLifecycle);
      } catch (e) {
        throw new BadRequestException((e as Error).message);
      }

      const updated = await tx.retailInventoryUnit.update({
        where: { id: unitId },
        data: { lifecycle: dto.toLifecycle },
      });

      await tx.retailUnitStatusHistory.create({
        data: {
          unitId,
          fromLifecycle: unit.lifecycle,
          toLifecycle: dto.toLifecycle,
          reason: dto.reason,
          actorId: user.id,
        },
      });

      await this.recomputeProductStockCache(tx, unit.productId);
      return this.mapUnit(updated);
    });
  }

  async listUnits(params: {
    page?: number;
    limit?: number;
    productId?: string;
    categoryId?: string;
    brandId?: string;
    lifecycle?: RetailUnitLifecycle;
    verification?: 'unverified' | 'verified';
    source?: string;
    search?: string;
    canViewCost?: boolean;
  }): Promise<{ items: RetailUnitResponseDto[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(Math.max(1, params.limit ?? 25), 100);
    const where: Prisma.RetailInventoryUnitWhereInput = {};

    if (params.productId) where.productId = params.productId;
    if (params.verification === 'unverified') {
      where.lifecycle = RetailUnitLifecycle.UNVERIFIED;
    } else if (params.verification === 'verified') {
      where.lifecycle = { not: RetailUnitLifecycle.UNVERIFIED };
    } else if (params.lifecycle) {
      where.lifecycle = params.lifecycle;
    }

    if (params.categoryId) {
      where.product = { ...(where.product as Prisma.ProductWhereInput || {}), categoryId: params.categoryId };
    }
    if (params.brandId) {
      where.product = { ...(where.product as Prisma.ProductWhereInput || {}), brandId: params.brandId };
    }
    if (params.source === 'OPENING_STOCK') {
      where.openingStockEntryId = { not: null };
    } else if (params.source === 'QUICK_RECEIVE') {
      where.quickReceiveEntryId = { not: null };
    } else if (params.source === 'MIGRATION') {
      where.migrationBatchId = { not: null };
    }

    if (params.search?.trim()) {
      const term = params.search.trim();
      where.OR = [
        { unitBarcode: { contains: term, mode: 'insensitive' } },
        { unitCode: { contains: term, mode: 'insensitive' } },
        { product: { name: { contains: term, mode: 'insensitive' } } },
        { product: { sku: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [total, rows] = await Promise.all([
      this.prisma.retailInventoryUnit.count({ where }),
      this.prisma.retailInventoryUnit.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          product: {
            include: {
              category: true,
              retailBrand: true,
            },
          },
          openingStockEntry: true,
          quickReceiveEntry: true,
          migrationBatch: true,
          verifiedBy: { select: { id: true, username: true } },
        },
      }),
    ]);
    return {
      items: rows.map((r) => this.mapUnit(r, params.canViewCost ?? true)),
      total,
      page,
      limit,
    };
  }

  async verifyUnit(barcode: string, user: CurrentUserDto, reason: string): Promise<RetailUnitResponseDto> {
    const normalized = normalizeUnitBarcodeLookup(barcode);
    if (!normalized) throw new BadRequestException('Barcode is required');

    return this.prisma.$transaction(async (tx) => {
      const unit = await tx.retailInventoryUnit.findFirst({
        where: { OR: [{ unitBarcode: normalized }, { unitCode: normalized }] },
        include: { product: { select: { isActive: true } } },
      });
      if (!unit) throw new NotFoundException('Unknown unit barcode');

      if (unit.lifecycle !== RetailUnitLifecycle.UNVERIFIED) {
        throw new BadRequestException(`Unit is ${unit.lifecycle}; only UNVERIFIED units can be verified.`);
      }
      if (!unit.product.isActive) {
        throw new BadRequestException('Product is inactive.');
      }
      if (unit.expiryDate && unit.expiryDate < new Date()) {
        throw new BadRequestException('Unit is expired and cannot be verified as sellable.');
      }

      const updated = await tx.retailInventoryUnit.update({
        where: { id: unit.id },
        data: {
          lifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE,
          verifiedAt: new Date(),
          verifiedById: user.id,
        },
      });

      await tx.retailUnitStatusHistory.create({
        data: {
          unitId: unit.id,
          fromLifecycle: unit.lifecycle,
          toLifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE,
          reason,
          actorId: user.id,
        },
      });

      await this.recomputeProductStockCache(tx, unit.productId);
      return this.mapUnit(updated);
    });
  }
}