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
  RetailStockMigrationStatus,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { RetailUnitsService } from '@/modules/retail-units/retail-units.service';
import { mintRetailUnitsInTransaction } from '@/modules/retail-units/utils/retail-unit-mint.util';
import {
  ConfirmMigrationDto,
  CreateMigrationPreviewDto,
  MigrationEligibilityDto,
  MigrationBatchResponseDto,
} from './dto/retail-stock-migration.dto';

@Injectable()
export class RetailStockMigrationService {
  private readonly logger = new Logger(RetailStockMigrationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly retailUnitsService: RetailUnitsService,
  ) {}

  async getEligibility(productId: string): Promise<MigrationEligibilityDto> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { _count: { select: { movements: true, retailUnits: true } } },
    });
    if (!product) throw new NotFoundException('Product not found');

    const opening = await this.prisma.inventoryMovement.findFirst({
      where: { productId, movementType: InventoryMovementType.OPENING_STOCK },
      orderBy: { createdAt: 'desc' },
    });

    const warnings: string[] = [];
    let eligible = false;

    if (product.productType !== ProductType.RETAIL) {
      warnings.push('Not a RETAIL product');
    } else if (product.serializationMode !== ProductSerializationMode.LEGACY_QTY) {
      warnings.push(`Serialization mode is ${product.serializationMode}`);
    } else if (product._count.retailUnits > 0) {
      warnings.push('Product already has serialized units');
    } else if (product.currentStock <= 0 && product._count.movements === 0) {
      warnings.push('No legacy stock — use new Opening Stock entry instead');
    } else {
      eligible = true;
    }

    if (product.currentStock > 0 && product._count.movements === 0) {
      warnings.push('Stock without movements (import anomaly) — reconcile before migration');
      eligible = false;
    }

    return {
      productId,
      sku: product.sku,
      name: product.name,
      currentStock: product.currentStock,
      movementCount: product._count.movements,
      unitCount: product._count.retailUnits,
      serializationMode: product.serializationMode,
      suggestedCost:
        opening?.unitCost != null
          ? Number(opening.unitCost)
          : product.costPrice != null
            ? Number(product.costPrice)
            : null,
      costUncertain: opening?.unitCost == null && product.costPrice == null,
      eligible,
      warnings,
    };
  }

  async createPreview(dto: CreateMigrationPreviewDto, user: CurrentUserDto): Promise<MigrationBatchResponseDto> {
    const eligibility = await this.getEligibility(dto.productId);
    if (!eligibility.eligible) {
      throw new BadRequestException(eligibility.warnings.join('; '));
    }

    if (dto.physicalCount !== eligibility.currentStock) {
      throw new BadRequestException(
        `Physical count (${dto.physicalCount}) must match system stock (${eligibility.currentStock}) before migration. Run stock count reconciliation first.`,
      );
    }
    if (dto.physicalCount <= 0) {
      throw new BadRequestException('Physical count must be positive');
    }

    const existing = await this.prisma.retailStockMigrationBatch.findFirst({
      where: { productId: dto.productId, status: RetailStockMigrationStatus.DRAFT },
    });
    if (existing) {
      throw new ConflictException(`Draft migration batch ${existing.batchNumber} already exists`);
    }

    const seqResult = await this.prisma.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('retail_migration_batch_number_seq')::text AS nextval
    `;
    const batchNumber = `MIG-${(seqResult[0]?.nextval ?? '1').padStart(5, '0')}`;
    const created = await this.prisma.retailStockMigrationBatch.create({
      data: {
        batchNumber,
        productId: dto.productId,
        legacySystemStock: eligibility.currentStock,
        physicalCount: dto.physicalCount,
        resolvedQuantity: dto.physicalCount,
        costSnapshot:
          dto.costSnapshot != null
            ? new Prisma.Decimal(dto.costSnapshot.toFixed(2))
            : eligibility.suggestedCost != null
              ? new Prisma.Decimal(eligibility.suggestedCost.toFixed(2))
              : null,
        notes: dto.notes?.trim() || null,
        movementCountAtRun: eligibility.movementCount,
        createdById: user.id,
      },
    });

    await this.prisma.retailStockMigrationAudit.create({
      data: {
        batchId: created.id,
        action: 'PREVIEW_CREATED',
        summary: `Migration preview for ${eligibility.sku} qty=${dto.physicalCount}`,
        actorId: user.id,
      },
    });

    return this.mapBatch(created);
  }

  async confirm(batchId: string, dto: ConfirmMigrationDto, user: CurrentUserDto): Promise<MigrationBatchResponseDto> {
    if (dto.idempotencyKey) {
      const existing = await this.prisma.retailStockMigrationBatch.findFirst({
        where: { idempotencyKey: dto.idempotencyKey, status: RetailStockMigrationStatus.CONFIRMED },
      });
      if (existing) return this.mapBatch(existing);
    }

    return this.prisma.$transaction(async (tx) => {
      const batch = await tx.retailStockMigrationBatch.findUnique({ where: { id: batchId } });
      if (!batch) throw new NotFoundException('Migration batch not found');
      if (batch.status !== RetailStockMigrationStatus.DRAFT) {
        throw new ConflictException(`Batch status is ${batch.status}`);
      }

      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `product_stock_${batch.productId}`,
      );

      const product = await tx.product.findUnique({ where: { id: batch.productId } });
      if (!product || product.productType !== ProductType.RETAIL) {
        throw new BadRequestException('Invalid product');
      }
      if (product.serializationMode !== ProductSerializationMode.LEGACY_QTY) {
        throw new ConflictException('Product is not in legacy quantity mode');
      }

      const unitCount = await tx.retailInventoryUnit.count({ where: { productId: product.id } });
      if (unitCount > 0) {
        throw new ConflictException('Units already exist — migration would double-count stock');
      }

      if (product.currentStock !== batch.resolvedQuantity) {
        throw new ConflictException(
          'System stock changed since preview. Create a new migration preview after reconciliation.',
        );
      }

      await tx.product.update({
        where: { id: product.id },
        data: { serializationMode: ProductSerializationMode.MIGRATION_PREPARED },
      });

      const cost = batch.costSnapshot ?? product.costPrice;

      await mintRetailUnitsInTransaction(tx, {
        productId: product.id,
        quantity: batch.resolvedQuantity,
        purchaseCostSnapshot: cost,
        migrationBatchId: batch.id,
        reason: `Legacy migration ${batch.batchNumber}`,
        actorId: user.id,
      });

      await tx.product.update({
        where: { id: product.id },
        data: { serializationMode: ProductSerializationMode.SERIALIZED_PENDING_VERIFICATION },
      });

      await this.retailUnitsService.recomputeProductStockCache(tx, product.id);

      const updated = await tx.retailStockMigrationBatch.update({
        where: { id: batchId },
        data: {
          status: RetailStockMigrationStatus.CONFIRMED,
          idempotencyKey: dto.idempotencyKey ?? batch.idempotencyKey,
          confirmedById: user.id,
          confirmedAt: new Date(),
        },
      });

      await tx.retailStockMigrationAudit.create({
        data: {
          batchId,
          action: 'MIGRATION_CONFIRMED',
          summary: dto.reason,
          actorId: user.id,
        },
      });

      await this.auditService.logEvent({
        action: 'RETAIL_STOCK_MIGRATION_CONFIRM',
        status: 'SUCCESS',
        actorId: user.id,
        actorUsername: user.username,
        targetId: batchId,
        targetType: 'RETAIL_STOCK_MIGRATION',
        details: {
          batchNumber: batch.batchNumber,
          quantity: batch.resolvedQuantity,
          productSku: product.sku,
        },
      });

      this.logger.log(`Migration ${batch.batchNumber} confirmed for ${product.sku}`);
      return this.mapBatch(updated);
    });
  }

  async getBatchById(id: string): Promise<MigrationBatchResponseDto> {
    const row = await this.prisma.retailStockMigrationBatch.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Migration batch not found');
    return this.mapBatch(row);
  }

  private mapBatch(row: any): MigrationBatchResponseDto {
    return {
      id: row.id,
      batchNumber: row.batchNumber,
      productId: row.productId,
      status: row.status,
      legacySystemStock: row.legacySystemStock,
      physicalCount: row.physicalCount,
      resolvedQuantity: row.resolvedQuantity,
      costSnapshot: row.costSnapshot != null ? Number(row.costSnapshot) : null,
      movementCountAtRun: row.movementCountAtRun,
      notes: row.notes,
      confirmedAt: row.confirmedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}