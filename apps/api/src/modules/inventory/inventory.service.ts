import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma, InventoryMovementType, ProductType, StockAdjustmentType } from '@prisma/client';
import { assertLegacyQuantityMutationAllowed } from '@/modules/retail-units/utils/product-serialization.util';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import {
  RegisterOpeningStockDto,
  CreateStockAdjustmentDto,
  StockAdjustmentDirection,
  ReconcileStockCountDto,
  InventoryMovementFilterDto,
  InventoryMovementResponseDto,
  PaginatedInventoryMovementsResponseDto,
  StockAdjustmentResponseDto,
  StockDashboardSummaryDto,
} from './dto';
import { ProductResponseDto } from '@/modules/products/dto/product-response.dto';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Generates sequential human-readable inventory movement identifier (MOV-00001)
   */
  private async generateMovementNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('inventory_movement_number_seq')::text as nextval
    `;
    const seq = (Array.isArray(result) && result[0]?.nextval) ? result[0].nextval : '1';
    return `MOV-${seq.padStart(5, '0')}`;
  }

  /**
   * Generates sequential human-readable stock adjustment identifier (ADJ-00001)
   */
  private async generateAdjustmentNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('stock_adjustment_number_seq')::text as nextval
    `;
    const seq = (Array.isArray(result) && result[0]?.nextval) ? result[0].nextval : '1';
    return `ADJ-${seq.padStart(5, '0')}`;
  }

  /**
   * Registers one-time opening stock for a product.
   * Enforces that no prior movements exist for this SKU.
   */
  async registerOpeningStock(
    dto: RegisterOpeningStockDto,
    user: CurrentUserDto,
  ): Promise<InventoryMovementResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      // 1. Transactional advisory lock on product to prevent concurrent modifications
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `product_stock_${dto.productId}`,
      );

      // 2. Check idempotency if provided
      if (dto.idempotencyKey) {
        const existingMovement = await tx.inventoryMovement.findUnique({
          where: { idempotencyKey: dto.idempotencyKey },
          include: {
            product: { select: { id: true, sku: true, name: true } },
            operator: { select: { id: true, username: true, fullName: true } },
          },
        });
        if (existingMovement) {
          this.logger.warn(`Idempotent replay of opening stock registration: ${dto.idempotencyKey}`);
          return this.mapMovementToResponse(existingMovement);
        }
      }

      // 3. Fetch product
      const product = await tx.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product) {
        throw new NotFoundException(`Product with ID ${dto.productId} not found`);
      }

      if (product.productType === ProductType.RETAIL) {
        throw new BadRequestException(
          'RETAIL products use serialized Opening Stock Entries. Use POST /api/v1/opening-stock-entries instead.',
        );
      }

      // 4. Invariant: Check if any movements exist for this product
      const movementCount = await tx.inventoryMovement.count({
        where: { productId: dto.productId },
      });

      if (movementCount > 0) {
        throw new ConflictException(
          `Opening stock has already been initialized for product "${product.name}" (${product.sku}). Use the stock adjustment workflow for inventory changes.`,
        );
      }

      if (dto.quantity < 0) {
        throw new BadRequestException('Opening stock quantity cannot be negative.');
      }

      const balanceBefore = 0;
      const balanceAfter = dto.quantity;
      const quantityDelta = dto.quantity;
      const movementNumber = await this.generateMovementNumber(tx);

      // 5. Create append-only inventory movement
      const movement = await tx.inventoryMovement.create({
        data: {
          movementNumber,
          productId: product.id,
          movementType: InventoryMovementType.OPENING_STOCK,
          quantity: dto.quantity,
          quantityDelta,
          balanceBefore,
          balanceAfter,
          sourceType: 'OPENING_STOCK',
          sourceReference: 'INITIAL_STOCK_TAKE',
          unitCost: dto.unitCost !== undefined ? new Prisma.Decimal(dto.unitCost) : null,
          reason: dto.reason.trim(),
          operatorId: user.id,
          idempotencyKey: dto.idempotencyKey || null,
        },
        include: {
          product: { select: { id: true, sku: true, name: true } },
          operator: { select: { id: true, username: true, fullName: true } },
        },
      });

      // 6. Atomically update materialized currentStock on Product
      await tx.product.update({
        where: { id: product.id },
        data: {
          currentStock: balanceAfter,
          updatedById: user.id,
        },
      });

      // 7. Audit log
      await this.auditService.logEvent({
        action: 'INVENTORY_OPENING_STOCK',
        status: 'SUCCESS',
        actorId: user.id,
        actorUsername: user.username,
        targetId: movement.id,
        targetType: 'INVENTORY_MOVEMENT',
        details: {
          productId: product.id,
          sku: product.sku,
          openingQuantity: dto.quantity,
          movementNumber,
          reason: dto.reason.trim(),
        },
      });

      this.logger.log(
        `Opening stock (${dto.quantity} units) registered for "${product.name}" (${product.sku}) by ${user.username} [${movementNumber}]`,
      );

      return this.mapMovementToResponse(movement);
    });
  }

  /**
   * Records an authorized manual stock increase or decrease with mandatory reason.
   */
  async createStockAdjustment(
    dto: CreateStockAdjustmentDto,
    user: CurrentUserDto,
  ): Promise<StockAdjustmentResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      // 1. Transactional advisory lock on product
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `product_stock_${dto.productId}`,
      );

      // 2. Check idempotency if provided
      if (dto.idempotencyKey) {
        const existingAdj = await tx.stockAdjustment.findUnique({
          where: { idempotencyKey: dto.idempotencyKey },
          include: {
            product: { select: { id: true, sku: true, name: true } },
            operator: { select: { id: true, username: true, fullName: true } },
            movement: true,
          },
        });
        if (existingAdj) {
          this.logger.warn(`Idempotent replay of stock adjustment: ${dto.idempotencyKey}`);
          return this.mapAdjustmentToResponse(existingAdj);
        }
      }

      // 3. Re-read product under lock
      const product = await tx.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product) {
        throw new NotFoundException(`Product with ID ${dto.productId} not found`);
      }

      const retailUnitCount = await tx.retailInventoryUnit.count({ where: { productId: product.id } });
      try {
        assertLegacyQuantityMutationAllowed(product.productType, product.serializationMode, retailUnitCount);
      } catch (e) {
        throw new BadRequestException((e as Error).message);
      }

      if (dto.quantity <= 0) {
        throw new BadRequestException('Adjustment quantity must be a positive integer greater than zero.');
      }

      const balanceBefore = product.currentStock;
      let balanceAfter: number;
      let quantityDelta: number;
      let movementType: InventoryMovementType;

      if (dto.type === StockAdjustmentDirection.INCREASE) {
        quantityDelta = dto.quantity;
        balanceAfter = balanceBefore + dto.quantity;
        movementType = InventoryMovementType.ADJUSTMENT_IN;
      } else {
        quantityDelta = -dto.quantity;
        balanceAfter = balanceBefore - dto.quantity;
        movementType = InventoryMovementType.ADJUSTMENT_OUT;

        if (balanceAfter < 0) {
          throw new BadRequestException(
            `Insufficient stock for product "${product.name}" (${product.sku}). Available: ${balanceBefore}, Requested reduction: ${dto.quantity}. Negative inventory is strictly prohibited.`,
          );
        }
      }

      const movementNumber = await this.generateMovementNumber(tx);
      const adjustmentNumber = await this.generateAdjustmentNumber(tx);

      // 4. Create Movement record
      const movement = await tx.inventoryMovement.create({
        data: {
          movementNumber,
          productId: product.id,
          movementType,
          quantity: dto.quantity,
          quantityDelta,
          balanceBefore,
          balanceAfter,
          sourceType: 'STOCK_ADJUSTMENT',
          sourceReference: adjustmentNumber,
          reason: dto.reason.trim(),
          operatorId: user.id,
          idempotencyKey: dto.idempotencyKey ? `mov_${dto.idempotencyKey}` : null,
        },
      });

      // 5. Create Adjustment record
      const adjustment = await tx.stockAdjustment.create({
        data: {
          adjustmentNumber,
          productId: product.id,
          type:
            dto.type === StockAdjustmentDirection.INCREASE
              ? StockAdjustmentType.INCREASE
              : StockAdjustmentType.DECREASE,
          quantity: dto.quantity,
          systemStock: balanceBefore,
          physicalStock: balanceAfter,
          variance: quantityDelta,
          reason: dto.reason.trim(),
          notes: dto.notes?.trim() || null,
          operatorId: user.id,
          movementId: movement.id,
          idempotencyKey: dto.idempotencyKey || null,
        },
        include: {
          product: { select: { id: true, sku: true, name: true } },
          operator: { select: { id: true, username: true, fullName: true } },
          movement: true,
        },
      });

      // 6. Atomically update current stock on Product
      await tx.product.update({
        where: { id: product.id },
        data: {
          currentStock: balanceAfter,
          updatedById: user.id,
        },
      });

      // 7. Audit log
      await this.auditService.logEvent({
        action: 'INVENTORY_STOCK_ADJUSTMENT',
        status: 'SUCCESS',
        actorId: user.id,
        actorUsername: user.username,
        targetId: adjustment.id,
        targetType: 'STOCK_ADJUSTMENT',
        details: {
          productId: product.id,
          sku: product.sku,
          adjustmentNumber,
          movementNumber,
          type: dto.type,
          quantity: dto.quantity,
          balanceBefore,
          balanceAfter,
          reason: dto.reason.trim(),
        },
      });

      this.logger.log(
        `Stock adjustment [${adjustmentNumber}] posted on "${product.name}" (${product.sku}): ${dto.type} ${dto.quantity} units (Old: ${balanceBefore}, New: ${balanceAfter}) by ${user.username}`,
      );

      return this.mapAdjustmentToResponse(adjustment);
    });
  }

  /**
   * Reconciles physical stock count with system stock, posting a compensating movement for variances.
   */
  async reconcileStockCount(
    dto: ReconcileStockCountDto,
    user: CurrentUserDto,
  ): Promise<StockAdjustmentResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      // 1. Transactional advisory lock
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `product_stock_${dto.productId}`,
      );

      // 2. Check idempotency
      if (dto.idempotencyKey) {
        const existingAdj = await tx.stockAdjustment.findUnique({
          where: { idempotencyKey: dto.idempotencyKey },
          include: {
            product: { select: { id: true, sku: true, name: true } },
            operator: { select: { id: true, username: true, fullName: true } },
            movement: true,
          },
        });
        if (existingAdj) {
          return this.mapAdjustmentToResponse(existingAdj);
        }
      }

      // 3. Re-read product under lock
      const product = await tx.product.findUnique({
        where: { id: dto.productId },
      });

      if (!product) {
        throw new NotFoundException(`Product with ID ${dto.productId} not found`);
      }

      const retailUnitCount = await tx.retailInventoryUnit.count({ where: { productId: product.id } });
      try {
        assertLegacyQuantityMutationAllowed(product.productType, product.serializationMode, retailUnitCount);
      } catch (e) {
        throw new BadRequestException((e as Error).message);
      }

      if (dto.physicalCount < 0) {
        throw new BadRequestException('Physical counted quantity cannot be negative.');
      }

      const systemStock = product.currentStock;
      const physicalStock = dto.physicalCount;
      const variance = physicalStock - systemStock;

      let movementType: InventoryMovementType;
      let quantityMagnitude: number;
      let quantityDelta: number;

      if (variance >= 0) {
        movementType = InventoryMovementType.ADJUSTMENT_IN;
        quantityMagnitude = variance;
        quantityDelta = variance;
      } else {
        movementType = InventoryMovementType.ADJUSTMENT_OUT;
        quantityMagnitude = Math.abs(variance);
        quantityDelta = variance;
      }

      const balanceBefore = systemStock;
      const balanceAfter = physicalStock;
      const movementNumber = await this.generateMovementNumber(tx);
      const adjustmentNumber = await this.generateAdjustmentNumber(tx);

      // 4. Create Movement record
      const movement = await tx.inventoryMovement.create({
        data: {
          movementNumber,
          productId: product.id,
          movementType,
          quantity: quantityMagnitude,
          quantityDelta,
          balanceBefore,
          balanceAfter,
          sourceType: 'STOCK_COUNT',
          sourceReference: adjustmentNumber,
          reason: dto.reason.trim(),
          operatorId: user.id,
          idempotencyKey: dto.idempotencyKey ? `mov_${dto.idempotencyKey}` : null,
        },
      });

      // 5. Create Stock Adjustment record with reconciliation metadata
      const adjustment = await tx.stockAdjustment.create({
        data: {
          adjustmentNumber,
          productId: product.id,
          type: StockAdjustmentType.COUNT_RECONCILIATION,
          quantity: quantityMagnitude,
          systemStock,
          physicalStock,
          variance,
          reason: dto.reason.trim(),
          notes: dto.notes?.trim() || null,
          operatorId: user.id,
          movementId: movement.id,
          idempotencyKey: dto.idempotencyKey || null,
        },
        include: {
          product: { select: { id: true, sku: true, name: true } },
          operator: { select: { id: true, username: true, fullName: true } },
          movement: true,
        },
      });

      // 6. Update product current stock to physical count
      await tx.product.update({
        where: { id: product.id },
        data: {
          currentStock: physicalStock,
          updatedById: user.id,
        },
      });

      // 7. Audit log
      await this.auditService.logEvent({
        action: 'INVENTORY_STOCK_COUNT_RECONCILIATION',
        status: 'SUCCESS',
        actorId: user.id,
        actorUsername: user.username,
        targetId: adjustment.id,
        targetType: 'STOCK_ADJUSTMENT',
        details: {
          productId: product.id,
          sku: product.sku,
          adjustmentNumber,
          systemStock,
          physicalStock,
          variance,
          reason: dto.reason.trim(),
        },
      });

      this.logger.log(
        `Physical stock count reconciled for "${product.name}" (${product.sku}): System: ${systemStock}, Counted: ${physicalStock}, Variance: ${variance > 0 ? '+' : ''}${variance} [${adjustmentNumber}] by ${user.username}`,
      );

      return this.mapAdjustmentToResponse(adjustment);
    });
  }

  /**
   * Retrieves paginated, filterable stock movements.
   */
  async getMovements(filter: InventoryMovementFilterDto): Promise<PaginatedInventoryMovementsResponseDto> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(100, Math.max(1, filter.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.InventoryMovementWhereInput = {};

    if (filter.productId) {
      where.productId = filter.productId;
    }

    if (filter.movementType) {
      where.movementType = filter.movementType;
    }

    if (filter.fromDate || filter.toDate) {
      where.createdAt = {};
      if (filter.fromDate) {
        where.createdAt.gte = new Date(filter.fromDate);
      }
      if (filter.toDate) {
        where.createdAt.lte = new Date(filter.toDate);
      }
    }

    if (filter.search) {
      const term = filter.search.trim();
      where.OR = [
        { movementNumber: { contains: term, mode: 'insensitive' } },
        { reason: { contains: term, mode: 'insensitive' } },
        { sourceReference: { contains: term, mode: 'insensitive' } },
        { product: { name: { contains: term, mode: 'insensitive' } } },
        { product: { sku: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [total, movements] = await Promise.all([
      this.prisma.inventoryMovement.count({ where }),
      this.prisma.inventoryMovement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { id: true, sku: true, name: true } },
          operator: { select: { id: true, username: true, fullName: true } },
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items: movements.map((m) => this.mapMovementToResponse(m)),
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Computes stock dashboard metrics and low-stock alerts.
   */
  async getDashboardSummary(): Promise<StockDashboardSummaryDto> {
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    const totalSkus = products.length;
    let inStockSkus = 0;
    let lowStockSkus = 0;
    let outOfStockSkus = 0;
    let totalUnitsInStock = 0;

    const lowStockProducts: ProductResponseDto[] = [];

    for (const p of products) {
      const stock = p.currentStock;
      const min = p.minStockLevel;

      totalUnitsInStock += stock;

      if (stock <= 0) {
        outOfStockSkus++;
        lowStockProducts.push(this.mapProductToResponse(p));
      } else if (stock <= min) {
        lowStockSkus++;
        inStockSkus++;
        lowStockProducts.push(this.mapProductToResponse(p));
      } else {
        inStockSkus++;
      }
    }

    // Sort low stock products by most critical (lowest stock first)
    lowStockProducts.sort((a, b) => a.currentStock - b.currentStock);

    // Fetch 10 most recent movements and total serialized physical units
    const [recentMovements, totalSerializedUnits] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { id: true, sku: true, name: true } },
          operator: { select: { id: true, username: true, fullName: true } },
        },
      }),
      this.prisma.retailInventoryUnit.count(),
    ]);

    return {
      totalSkus,
      inStockSkus,
      lowStockSkus,
      outOfStockSkus,
      totalUnitsInStock,
      totalSerializedUnits,
      disclaimer:
        'Total units represent aggregate physical quantities across all SKUs and must not be interpreted as an inventory financial valuation (TBD-011).',
      lowStockProducts: lowStockProducts.slice(0, 10),
      recentMovements: recentMovements.map((m) => this.mapMovementToResponse(m)),
    };
  }

  private mapMovementToResponse(m: any): InventoryMovementResponseDto {
    return {
      id: m.id,
      movementNumber: m.movementNumber,
      productId: m.productId,
      product: {
        id: m.product.id,
        sku: m.product.sku,
        name: m.product.name,
      },
      movementType: m.movementType,
      quantity: m.quantity,
      quantityDelta: m.quantityDelta,
      balanceBefore: m.balanceBefore,
      balanceAfter: m.balanceAfter,
      sourceType: m.sourceType,
      sourceReference: m.sourceReference,
      unitCost: m.unitCost !== null && m.unitCost !== undefined ? Number(m.unitCost) : null,
      reason: m.reason,
      operator: {
        id: m.operator.id,
        username: m.operator.username,
        fullName: m.operator.fullName,
      },
      createdAt: m.createdAt.toISOString(),
    };
  }

  private mapAdjustmentToResponse(a: any): StockAdjustmentResponseDto {
    return {
      id: a.id,
      adjustmentNumber: a.adjustmentNumber,
      productId: a.productId,
      product: {
        id: a.product.id,
        sku: a.product.sku,
        name: a.product.name,
      },
      type: a.type,
      quantity: a.quantity,
      systemStock: a.systemStock,
      physicalStock: a.physicalStock,
      variance: a.variance,
      reason: a.reason,
      notes: a.notes,
      operator: {
        id: a.operator.id,
        username: a.operator.username,
        fullName: a.operator.fullName,
      },
      movementNumber: a.movement.movementNumber,
      currentStock: a.movement.balanceAfter,
      createdAt: a.createdAt.toISOString(),
    };
  }

  private mapProductToResponse(p: any): ProductResponseDto {
    const currentStock = p.currentStock ?? 0;
    const minStockLevel = p.minStockLevel ?? 5;
    return {
      id: p.id,
      sku: p.sku,
      barcode: p.barcode,
      name: p.name,
      category: {
        id: p.category.id,
        name: p.category.name,
      },
      brand: p.brand,
      description: p.description,
      unitOfMeasure: p.unitOfMeasure,
      sellingPrice: Number(p.sellingPrice),
      costPrice: p.costPrice !== null && p.costPrice !== undefined ? Number(p.costPrice) : null,
      minStockLevel,
      currentStock,
      isLowStock: currentStock <= minStockLevel,
      isOutOfStock: currentStock <= 0,
      isActive: p.isActive,
      productType: p.productType ?? 'RETAIL',
      serializationMode: p.serializationMode ?? 'LEGACY_QTY',
      colorCode: p.colorCode ?? null,
      isColorShade: p.isColorShade ?? false,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    };
  }
}
