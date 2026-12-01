import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryMovementType,
  Prisma,
  ProductSerializationMode,
  ProductType,
  QuickStockReceiveStatus,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { RetailUnitsService } from '@/modules/retail-units/retail-units.service';
import { mintRetailUnitsInTransaction } from '@/modules/retail-units/utils/retail-unit-mint.util';
import { usesSerializedStockAuthority } from '@/modules/retail-units/utils/product-serialization.util';
import {
  ConfirmQuickReceiveDto,
  CreateQuickReceiveDto,
  QuickReceiveResponseDto,
} from './dto/quick-stock-receive.dto';

@Injectable()
export class QuickStockReceiveService {
  private readonly logger = new Logger(QuickStockReceiveService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly retailUnitsService: RetailUnitsService,
  ) {}

  private async nextReceiveNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('quick_stock_receive_number_seq')::text AS nextval
    `;
    return `QRC-${(result[0]?.nextval ?? '1').padStart(5, '0')}`;
  }

  private async nextMovementNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('inventory_movement_number_seq')::text AS nextval
    `;
    return `MOV-${(result[0]?.nextval ?? '1').padStart(5, '0')}`;
  }

  private map(row: any): QuickReceiveResponseDto {
    return {
      id: row.id,
      receiveNumber: row.receiveNumber,
      productId: row.productId,
      product: row.product
        ? {
            id: row.product.id,
            sku: row.product.sku,
            name: row.product.name,
            sellingPrice: Number(row.product.sellingPrice),
            categoryName: row.product.category?.name ?? null,
            brandName: row.product.retailBrand?.name ?? row.product.brand ?? null,
            variantName: row.product.variantName ?? null,
          }
        : undefined,
      status: row.status,
      quantity: row.quantity,
      unitCost: row.unitCost != null ? Number(row.unitCost) : null,
      batchCode: row.batchCode,
      expiryDate: row.expiryDate ? row.expiryDate.toISOString().slice(0, 10) : null,
      branchId: row.branchId,
      receivedDate: row.receivedDate.toISOString().slice(0, 10),
      notes: row.notes,
      movementId: row.movementId,
      unitCount: row._count?.units ?? (row.units ? row.units.length : undefined),
      units: row.units
        ? row.units.map((u: any) => ({
            id: u.id,
            unitCode: u.unitCode,
            unitBarcode: u.unitBarcode,
            unitSequence: u.unitSequence != null ? Number(u.unitSequence) : undefined,
            lifecycle: u.lifecycle,
            sellingPrice: row.product?.sellingPrice != null ? Number(row.product.sellingPrice) : undefined,
            productName: row.product?.name,
          }))
        : undefined,
      postedAt: row.postedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async createDraft(dto: CreateQuickReceiveDto, user: CurrentUserDto): Promise<QuickReceiveResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
      include: { category: true, retailBrand: true },
    });
    if (!product || product.productType !== ProductType.RETAIL) {
      throw new BadRequestException('Quick receive applies to RETAIL products only');
    }
    const unitCount = await this.prisma.retailInventoryUnit.count({ where: { productId: product.id } });
    if (
      !usesSerializedStockAuthority(product.productType, product.serializationMode, unitCount) &&
      unitCount === 0
    ) {
      throw new ConflictException('Use Opening Stock first before quick receive for this SKU.');
    }

    const receiveNumber = await this.nextReceiveNumber(this.prisma);
    const created = await this.prisma.quickStockReceiveEntry.create({
      data: {
        receiveNumber,
        productId: dto.productId,
        quantity: dto.quantity,
        unitCost: dto.unitCost != null ? new Prisma.Decimal(dto.unitCost.toFixed(2)) : null,
        batchCode: dto.batchCode?.trim() || null,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        branchId: dto.branchId?.trim() || 'MAIN',
        receivedDate: dto.receivedDate ? new Date(dto.receivedDate) : new Date(),
        notes: dto.notes?.trim() || null,
        createdById: user.id,
      },
      include: {
        product: { include: { category: true, retailBrand: true } },
        _count: { select: { units: true } },
      },
    });
    return this.map(created);
  }

  async list(page = 1, limit = 20): Promise<{ items: QuickReceiveResponseDto[]; total: number }> {
    const [total, items] = await Promise.all([
      this.prisma.quickStockReceiveEntry.count(),
      this.prisma.quickStockReceiveEntry.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { include: { category: true, retailBrand: true } },
          _count: { select: { units: true } },
        },
      }),
    ]);
    return { items: items.map((i) => this.map(i)), total };
  }

  async findById(id: string): Promise<QuickReceiveResponseDto> {
    const row = await this.prisma.quickStockReceiveEntry.findUnique({
      where: { id },
      include: {
        product: { include: { category: true, retailBrand: true } },
        units: { orderBy: { unitSequence: 'asc' } },
        _count: { select: { units: true } },
      },
    });
    if (!row) {
      throw new NotFoundException(`Quick receive entry ${id} not found`);
    }
    return this.map(row);
  }

  async post(id: string, dto: ConfirmQuickReceiveDto, user: CurrentUserDto): Promise<QuickReceiveResponseDto> {
    if (dto.idempotencyKey) {
      const existing = await this.prisma.quickStockReceiveEntry.findFirst({
        where: { idempotencyKey: dto.idempotencyKey, status: QuickStockReceiveStatus.POSTED },
        include: {
          product: { include: { category: true, retailBrand: true } },
          units: { orderBy: { unitSequence: 'asc' } },
          _count: { select: { units: true } },
        },
      });
      if (existing) return this.map(existing);
    }

    return this.prisma.$transaction(async (tx) => {
      const entryPreview = await tx.quickStockReceiveEntry.findUnique({
        where: { id },
        select: { productId: true },
      });
      if (!entryPreview) throw new NotFoundException('Quick receive entry not found');
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `product_stock_${entryPreview.productId}`,
      );

      const entry = await tx.quickStockReceiveEntry.findUnique({ where: { id } });
      if (!entry) throw new NotFoundException('Quick receive entry not found');
      if (entry.status !== QuickStockReceiveStatus.DRAFT) {
        throw new ConflictException(`Entry status is ${entry.status}`);
      }

      const product = await tx.product.findUnique({ where: { id: entry.productId } });
      if (!product) throw new BadRequestException('Product not found');

      const balanceBefore = product.currentStock;
      const balanceAfter = balanceBefore + entry.quantity;
      const movementNumber = await this.nextMovementNumber(tx);

      const movement = await tx.inventoryMovement.create({
        data: {
          movementNumber,
          productId: product.id,
          movementType: InventoryMovementType.QUICK_STOCK_RECEIVE,
          quantity: entry.quantity,
          quantityDelta: entry.quantity,
          balanceBefore,
          balanceAfter,
          sourceType: 'QUICK_STOCK_RECEIVE',
          sourceReference: entry.receiveNumber,
          unitCost: entry.unitCost,
          reason: dto.reason.trim(),
          operatorId: user.id,
          idempotencyKey: dto.idempotencyKey ?? null,
        },
      });

      await mintRetailUnitsInTransaction(tx, {
        productId: product.id,
        quantity: entry.quantity,
        purchaseCostSnapshot: entry.unitCost ?? product.costPrice,
        batchCode: entry.batchCode,
        expiryDate: entry.expiryDate,
        branchId: entry.branchId,
        quickReceiveEntryId: entry.id,
        reason: `Quick receive ${entry.receiveNumber}`,
        actorId: user.id,
      });

      if (product.serializationMode === ProductSerializationMode.LEGACY_QTY) {
        await tx.product.update({
          where: { id: product.id },
          data: { serializationMode: ProductSerializationMode.SERIALIZED_PENDING_VERIFICATION },
        });
      }

      await this.retailUnitsService.recomputeProductStockCache(tx, product.id);

      const posted = await tx.quickStockReceiveEntry.update({
        where: { id },
        data: {
          status: QuickStockReceiveStatus.POSTED,
          movementId: movement.id,
          idempotencyKey: dto.idempotencyKey ?? entry.idempotencyKey,
          postedById: user.id,
          postedAt: new Date(),
        },
        include: {
          product: { include: { category: true, retailBrand: true } },
          units: { orderBy: { unitSequence: 'asc' } },
          _count: { select: { units: true } },
        },
      });

      await this.auditService.logEvent({
        action: 'QUICK_STOCK_RECEIVE_POST',
        status: 'SUCCESS',
        actorId: user.id,
        actorUsername: user.username,
        targetId: posted.id,
        targetType: 'QUICK_STOCK_RECEIVE',
        details: { receiveNumber: posted.receiveNumber, quantity: posted.quantity },
      });

      this.logger.log(`Posted quick receive ${posted.receiveNumber}`);
      return this.map(posted);
    });
  }
}