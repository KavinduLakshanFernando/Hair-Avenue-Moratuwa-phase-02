import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryMovementType,
  InventoryType,
  OpeningStockEntryStatus,
  Prisma,
  ProductSerializationMode,
  ProductType,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { RetailUnitsService } from '@/modules/retail-units/retail-units.service';
import { mintRetailUnitsInTransaction } from '@/modules/retail-units/utils/retail-unit-mint.util';
import {
  CreateOpeningStockEntryDto,
  OpeningStockEntryResponseDto,
  ConfirmOpeningStockEntryDto,
  PaginatedOpeningStockEntriesDto,
} from './dto/opening-stock-entry.dto';

@Injectable()
export class OpeningStockEntriesService {
  private readonly logger = new Logger(OpeningStockEntriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly retailUnitsService: RetailUnitsService,
  ) {}

  private async nextEntryNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('opening_stock_entry_number_seq')::text AS nextval
    `;
    const seq = (Array.isArray(result) && result[0]?.nextval) ? result[0].nextval : '1';
    return `OSK-${seq.padStart(5, '0')}`;
  }

  private async nextMovementNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('inventory_movement_number_seq')::text AS nextval
    `;
    const seq = (Array.isArray(result) && result[0]?.nextval) ? result[0].nextval : '1';
    return `MOV-${seq.padStart(5, '0')}`;
  }

  private mapEntry(row: any): OpeningStockEntryResponseDto {
    return {
      id: row.id,
      entryNumber: row.entryNumber,
      productId: row.productId,
      product: row.product
        ? { id: row.product.id, sku: row.product.sku, name: row.product.name, sellingPrice: Number(row.product.sellingPrice) }
        : undefined,
      status: row.status,
      inventoryType: row.inventoryType ?? InventoryType.RETAIL,
      quantity: row.quantity,
      unitCost: row.unitCost != null ? Number(row.unitCost) : null,
      batchCode: row.batchCode,
      expiryDate: row.expiryDate ? row.expiryDate.toISOString().slice(0, 10) : null,
      branchId: row.branchId,
      openingDate: row.openingDate.toISOString().slice(0, 10),
      notes: row.notes,
      movementId: row.movementId,
      unitCount: row._count?.units ?? row.unitCount,
      confirmedAt: row.confirmedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async createDraft(dto: CreateOpeningStockEntryDto, user: CurrentUserDto): Promise<OpeningStockEntryResponseDto> {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException('Product not found');
    if (!product.isActive) throw new BadRequestException('Product must be active');

    const inventoryType = dto.inventoryType ?? InventoryType.RETAIL;

    const existingOpeningMovement = await this.prisma.inventoryMovement.count({
      where: {
        productId: dto.productId,
        movementType: InventoryMovementType.OPENING_STOCK,
        inventoryType,
      },
    });
    if (existingOpeningMovement > 0) {
      throw new ConflictException(
        `Opening stock has already been initialized for this product in ${inventoryType}. Use stock receiving or adjustment for additional stock.`,
      );
    }

    const existingDraft = await this.prisma.openingStockEntry.findFirst({
      where: { productId: dto.productId, inventoryType, status: OpeningStockEntryStatus.DRAFT },
    });
    if (existingDraft) {
      throw new ConflictException(
        `Draft opening stock entry ${existingDraft.entryNumber} already exists for this product in ${inventoryType}`,
      );
    }

    const existingConfirmed = await this.prisma.openingStockEntry.findFirst({
      where: { productId: dto.productId, inventoryType, status: OpeningStockEntryStatus.CONFIRMED },
    });
    if (existingConfirmed) {
      throw new ConflictException(
        `Opening stock entry ${existingConfirmed.entryNumber} has already been confirmed for this product in ${inventoryType}. Use stock receiving or adjustment for additional stock.`,
      );
    }

    const entryNumber = await this.nextEntryNumber(this.prisma);
    const created = await this.prisma.openingStockEntry.create({
      data: {
        entryNumber,
        productId: dto.productId,
        inventoryType,
        quantity: dto.quantity,
        unitCost: dto.unitCost != null ? new Prisma.Decimal(dto.unitCost.toFixed(2)) : null,
        batchCode: dto.batchCode?.trim() || null,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        branchId: dto.branchId?.trim() || 'MAIN',
        openingDate: dto.openingDate ? new Date(dto.openingDate) : new Date(),
        notes: dto.notes?.trim() || null,
        createdById: user.id,
      },
      include: { product: { select: { id: true, sku: true, name: true, sellingPrice: true } }, _count: { select: { units: true } } },
    });

    return this.mapEntry(created);
  }

  async list(page = 1, limit = 20, productId?: string): Promise<PaginatedOpeningStockEntriesDto> {
    const where = productId ? { productId } : {};
    const [total, items] = await Promise.all([
      this.prisma.openingStockEntry.count({ where }),
      this.prisma.openingStockEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
          _count: { select: { units: true } },
        },
      }),
    ]);
    return {
      items: items.map((i) => this.mapEntry(i)),
      total,
      page,
      limit,
    };
  }

  async getById(id: string): Promise<OpeningStockEntryResponseDto> {
    const row = await this.prisma.openingStockEntry.findUnique({
      where: { id },
      include: {
        product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
        _count: { select: { units: true } },
        units: {
          select: { id: true, unitCode: true, unitBarcode: true, unitSequence: true, lifecycle: true },
          take: 500,
          orderBy: { unitSequence: 'asc' },
        },
      },
    });
    if (!row) throw new NotFoundException('Opening stock entry not found');
    const mapped = this.mapEntry(row);
    const units = (row.units || []).map((u: any) => ({
      ...u,
      unitSequence: u.unitSequence != null ? Number(u.unitSequence) : undefined,
    }));
    return { ...mapped, units };
  }

  async confirm(id: string, dto: ConfirmOpeningStockEntryDto, user: CurrentUserDto): Promise<OpeningStockEntryResponseDto> {
    if (dto.idempotencyKey) {
      const byKey = await this.prisma.openingStockEntry.findFirst({
        where: { idempotencyKey: dto.idempotencyKey, status: OpeningStockEntryStatus.CONFIRMED },
        include: {
          product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
          _count: { select: { units: true } },
          units: {
            select: { id: true, unitCode: true, unitBarcode: true, unitSequence: true, lifecycle: true },
            take: 1000,
            orderBy: { unitSequence: 'asc' },
          },
        },
      });
      if (byKey) {
        const mapped = this.mapEntry(byKey);
        const units = (byKey.units || []).map((u: any) => ({
          ...u,
          unitSequence: u.unitSequence != null ? Number(u.unitSequence) : undefined,
        }));
        return { ...mapped, units };
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const entryPreview = await tx.openingStockEntry.findUnique({ where: { id }, select: { productId: true } });
      if (!entryPreview) throw new NotFoundException('Opening stock entry not found');
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `product_stock_${entryPreview.productId}`,
      );

      const entry = await tx.openingStockEntry.findUnique({ where: { id } });
      if (!entry) throw new NotFoundException('Opening stock entry not found');
      if (entry.status !== OpeningStockEntryStatus.DRAFT) {
        throw new ConflictException(`Entry is ${entry.status}, only DRAFT can be confirmed`);
      }

      const product = await tx.product.findUnique({ where: { id: entry.productId } });
      if (!product) {
        throw new BadRequestException('Invalid product for opening stock');
      }

      const existingOpeningMovement = await tx.inventoryMovement.count({
        where: {
          productId: product.id,
          movementType: InventoryMovementType.OPENING_STOCK,
          inventoryType: entry.inventoryType,
        },
      });
      if (existingOpeningMovement > 0) {
        throw new ConflictException(
          `Opening stock has already been confirmed for product "${product.name}" in ${entry.inventoryType}.`,
        );
      }

      const unitCost = entry.unitCost ?? product.costPrice;
      const movementNumber = await this.nextMovementNumber(tx);
      const balanceBefore = product.currentStock;
      const balanceAfter = product.currentStock + entry.quantity;

      const movement = await tx.inventoryMovement.create({
        data: {
          movementNumber,
          productId: product.id,
          movementType: InventoryMovementType.OPENING_STOCK,
          inventoryType: entry.inventoryType,
          quantity: entry.quantity,
          quantityDelta: entry.quantity,
          balanceBefore,
          balanceAfter,
          sourceType: 'OPENING_STOCK_ENTRY',
          sourceReference: entry.entryNumber,
          unitCost: unitCost,
          reason: dto.reason?.trim() || `Opening stock entry ${entry.entryNumber} (${entry.inventoryType})`,
          operatorId: user.id,
          idempotencyKey: dto.idempotencyKey ?? null,
        },
      });

      await mintRetailUnitsInTransaction(tx, {
        productId: product.id,
        quantity: entry.quantity,
        inventoryType: entry.inventoryType,
        purchaseCostSnapshot: unitCost,
        batchCode: entry.batchCode,
        expiryDate: entry.expiryDate,
        branchId: entry.branchId,
        openingStockEntryId: entry.id,
        reason: `Opening stock ${entry.entryNumber} (${entry.inventoryType})`,
        actorId: user.id,
        verifyOnMint: true,
      });

      await tx.product.update({
        where: { id: product.id },
        data: {
          serializationMode: ProductSerializationMode.SERIALIZED,
          updatedById: user.id,
        },
      });

      await this.retailUnitsService.recomputeProductStockCache(tx, product.id);

      const confirmed = await tx.openingStockEntry.update({
        where: { id },
        data: {
          status: OpeningStockEntryStatus.CONFIRMED,
          movementId: movement.id,
          idempotencyKey: dto.idempotencyKey ?? entry.idempotencyKey,
          confirmedById: user.id,
          confirmedAt: new Date(),
        },
        include: {
          product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
          _count: { select: { units: true } },
          units: {
            select: { id: true, unitCode: true, unitBarcode: true, unitSequence: true, lifecycle: true },
            take: 1000,
            orderBy: { unitSequence: 'asc' },
          },
        },
      });

      await this.auditService.logEvent({
        action: 'OPENING_STOCK_ENTRY_CONFIRM',
        status: 'SUCCESS',
        actorId: user.id,
        actorUsername: user.username,
        targetId: confirmed.id,
        targetType: 'OPENING_STOCK_ENTRY',
        details: { entryNumber: confirmed.entryNumber, quantity: confirmed.quantity, movementNumber },
      });

      this.logger.log(`Confirmed opening stock ${confirmed.entryNumber} qty=${confirmed.quantity}`);
      const mapped = this.mapEntry(confirmed);
      const units = (confirmed.units || []).map((u: any) => ({
        ...u,
        unitSequence: u.unitSequence != null ? Number(u.unitSequence) : undefined,
      }));
      return { ...mapped, units };
    });
  }
}