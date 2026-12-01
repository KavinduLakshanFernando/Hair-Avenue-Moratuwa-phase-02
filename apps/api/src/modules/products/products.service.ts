import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import {
  CreateProductDto,
  UpdateProductDto,
  UpdateProductPriceDto,
  ToggleProductStatusDto,
  ProductFilterDto,
  StockStatusFilter,
  ProductResponseDto,
  PaginatedProductsResponseDto,
  ProductStockLifecycleResponseDto,
  GenerateProductBarcodeResponseDto,
} from './dto';
import {
  buildInternalSkuBarcodeFromSequence,
  validateRetailBarcodeForStorage,
} from './utils/retail-barcode.util';
import {
  deriveProductStockLifecycle,
  OPENING_STOCK_MOVEMENT,
} from './utils/product-stock-lifecycle.util';
import { RetailUnitsService } from '@/modules/retail-units/retail-units.service';
import { formatBarcodeSegment } from '@/modules/retail-units/utils/structured-unit-barcode.util';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly retailUnitsService: RetailUnitsService,
  ) {}

  async findAll(filter: ProductFilterDto): Promise<PaginatedProductsResponseDto> {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(100, Math.max(1, filter.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {};

    if (filter.categoryId) {
      where.categoryId = filter.categoryId;
    }

    if (filter.isActive !== undefined) {
      where.isActive = filter.isActive;
    }

    if (filter.search) {
      const term = filter.search.trim();
      where.OR = [
        { sku: { contains: term, mode: 'insensitive' } },
        { barcode: { contains: term, mode: 'insensitive' } },
        { name: { contains: term, mode: 'insensitive' } },
        { brand: { contains: term, mode: 'insensitive' } },
      ];
    }

    if (filter.stockStatus && filter.stockStatus !== StockStatusFilter.ALL) {
      if (filter.stockStatus === StockStatusFilter.OUT_OF_STOCK) {
        where.currentStock = { lte: 0 };
      } else if (filter.stockStatus === StockStatusFilter.LOW_STOCK) {
        // low stock: currentStock > 0 and currentStock <= minStockLevel
        // In prisma, we can filter currentStock > 0, and post-filter or use raw/computed if needed.
        // Or in Prisma: currentStock: { gt: 0 }
        where.currentStock = { gt: 0 };
      } else if (filter.stockStatus === StockStatusFilter.IN_STOCK) {
        where.currentStock = { gt: 0 };
      }
    }

    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ name: 'asc' }],
        include: {
          category: {
            select: { id: true, name: true, categoryCode: true },
          },
          retailBrand: {
            select: { id: true, name: true, brandCode: true },
          },
          retailUnits: {
            select: { id: true, lifecycle: true, verifiedAt: true },
          },
        },
      }),
    ]);

    // Apply low-stock threshold filtering if requested
    let resultItems = products.map((p) => this.mapToResponse(p));
    if (filter.stockStatus === StockStatusFilter.LOW_STOCK) {
      resultItems = resultItems.filter((item) => item.isLowStock && !item.isOutOfStock);
    }

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items: resultItems,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async findById(id: string): Promise<ProductResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: {
          select: { id: true, name: true, categoryCode: true },
        },
        retailBrand: {
          select: { id: true, name: true, brandCode: true },
        },
        retailUnits: {
          select: { id: true, lifecycle: true, verifiedAt: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    return this.mapToResponse(product);
  }

  async lookup(code: string): Promise<ProductResponseDto> {
    if (!code || !code.trim()) {
      throw new BadRequestException('Lookup code (SKU or barcode) is required');
    }

    const cleanCode = code.trim();

    // Look for exact SKU match or exact barcode match
    let product = await this.prisma.product.findFirst({
      where: {
        OR: [
          { sku: { equals: cleanCode, mode: 'insensitive' } },
          { barcode: { equals: cleanCode, mode: 'insensitive' } },
        ],
      },
      include: {
        category: {
          select: { id: true, name: true, categoryCode: true },
        },
        retailBrand: {
          select: { id: true, name: true, brandCode: true },
        },
        retailUnits: {
          select: { id: true, lifecycle: true, verifiedAt: true },
        },
      },
    });

    // Check if barcode matches structured rule: CCCC-BBBB-PPPP or CCCC-BBBB-PPPP-UUUUUU
    if (!product && /^(\d{4,})-(\d{4,})-(\d{4,})(-(\d{6,}))?$/.test(cleanCode)) {
      const parts = cleanCode.split('-');
      const productCodeNum = parseInt(parts[2], 10);
      product = await this.prisma.product.findFirst({
        where: { retailProductCode: productCodeNum },
        include: {
          category: {
            select: { id: true, name: true, categoryCode: true },
          },
          retailBrand: {
            select: { id: true, name: true, brandCode: true },
          },
          retailUnits: {
            select: { id: true, lifecycle: true, verifiedAt: true },
          },
        },
      });
    }

    // Check if matches physical retail unit barcode
    if (!product && this.prisma.retailInventoryUnit) {
      const unit = await this.prisma.retailInventoryUnit.findUnique({
        where: { unitCode: cleanCode },
        include: {
          product: {
            include: {
              category: { select: { id: true, name: true, categoryCode: true } },
              retailBrand: { select: { id: true, name: true, brandCode: true } },
            },
          },
        },
      });
      if (unit?.product) {
        product = unit.product as any;
      }
    }

    if (!product) {
      throw new NotFoundException(`No product found matching SKU or barcode "${cleanCode}"`);
    }

    return this.mapToResponse(product);
  }

  async create(dto: CreateProductDto, user: CurrentUserDto): Promise<ProductResponseDto> {
    const normalizedSku = dto.sku.trim().toUpperCase();
    const normalizedBarcode = this.resolveBarcodeInput(dto.barcode);

    // Check SKU uniqueness
    const existingSku = await this.prisma.product.findFirst({
      where: {
        sku: { equals: normalizedSku, mode: 'insensitive' },
      },
    });

    if (existingSku) {
      throw new ConflictException(`Product with SKU "${normalizedSku}" already exists`);
    }

    // Check Barcode uniqueness if barcode provided
    if (normalizedBarcode) {
      const existingBarcode = await this.prisma.product.findFirst({
        where: {
          barcode: { equals: normalizedBarcode, mode: 'insensitive' },
        },
      });

      if (existingBarcode) {
        throw new ConflictException(
          `Product with barcode "${normalizedBarcode}" already registered to SKU "${existingBarcode.sku}"`,
        );
      }
    }

    // Verify category exists and is active
    const category = await this.prisma.productCategory.findUnique({
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new NotFoundException(`Product category with ID ${dto.categoryId} not found`);
    }

    if (!category.isActive) {
      throw new BadRequestException(`Product category "${category.name}" is inactive. Cannot assign inactive category.`);
    }

    let brandId: string | null = dto.brandId ?? null;
    if (!brandId && dto.brand?.trim()) {
      const linked = await this.prisma.retailBrand.findFirst({
        where: { name: { equals: dto.brand.trim(), mode: 'insensitive' } },
      });
      brandId = linked?.id ?? null;
    }
    const productType = dto.productType ?? 'RETAIL';
    if (productType === 'RETAIL' && !brandId) {
      throw new BadRequestException(
        'RETAIL products require a brandId (or an existing brand name match) for structured barcodes.',
      );
    }

    if (brandId) {
      const brand = await this.prisma.retailBrand.findUnique({ where: { id: brandId } });
      if (!brand) {
        throw new NotFoundException(`Retail brand with ID ${brandId} not found`);
      }
      if (!brand.isActive) {
        throw new BadRequestException(
          `Brand "${brand.name}" is inactive. Choose an active brand for new products.`,
        );
      }
    }

    const productCodeRow = await this.prisma.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('retail_product_code_seq')::text AS nextval
    `;
    const retailProductCode =
      productType === 'RETAIL' ? parseInt(productCodeRow[0]?.nextval ?? '1', 10) : null;

    const product = await this.prisma.product.create({
      data: {
        sku: normalizedSku,
        barcode: normalizedBarcode,
        name: dto.name.trim(),
        categoryId: dto.categoryId,
        brandId,
        retailProductCode,
        variantName: dto.variantName?.trim() || null,
        brand: dto.brand?.trim() || null,
        description: dto.description?.trim() || null,
        unitOfMeasure: dto.unitOfMeasure?.trim().toUpperCase() || null,
        productType: dto.productType ?? 'RETAIL',
        colorCode: dto.colorCode?.trim() || null,
        isColorShade: dto.isColorShade ?? false,
        sellingPrice: new Prisma.Decimal(dto.sellingPrice),
        costPrice: dto.costPrice !== undefined ? new Prisma.Decimal(dto.costPrice) : null,
        minStockLevel: dto.minStockLevel ?? 5,
        currentStock: 0, // Stock starts at 0; must be initialized via opening stock or movements
        createdById: user.id,
        updatedById: user.id,
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_CREATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: product.id,
      targetType: 'PRODUCT',
      details: {
        sku: product.sku,
        name: product.name,
        sellingPrice: Number(product.sellingPrice),
        category: category.name,
      },
    });

    this.logger.log(`Product "${product.name}" (SKU: ${product.sku}) created by ${user.username}`);
    return this.mapToResponse(product);
  }

  async update(id: string, dto: UpdateProductDto, user: CurrentUserDto): Promise<ProductResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        _count: {
          select: { movements: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    // If SKU is being updated:
    if (dto.sku && dto.sku.trim().toUpperCase() !== product.sku) {
      if (product._count.movements > 0) {
        throw new BadRequestException(
          `Cannot change SKU for product "${product.name}" because ${product._count.movements} stock movement(s) already exist.`,
        );
      }

      const normalizedSku = dto.sku.trim().toUpperCase();
      const existingSku = await this.prisma.product.findFirst({
        where: {
          sku: { equals: normalizedSku, mode: 'insensitive' },
          id: { not: id },
        },
      });

      if (existingSku) {
        throw new ConflictException(`Product with SKU "${normalizedSku}" already exists`);
      }
    }

    // If Barcode is being updated:
    if (dto.barcode !== undefined) {
      const cleanBarcode = this.resolveBarcodeInput(dto.barcode);
      if (cleanBarcode && cleanBarcode !== product.barcode) {
        const existingBarcode = await this.prisma.product.findFirst({
          where: {
            barcode: { equals: cleanBarcode, mode: 'insensitive' },
            id: { not: id },
          },
        });

        if (existingBarcode) {
          throw new ConflictException(
            `Product with barcode "${cleanBarcode}" already registered to SKU "${existingBarcode.sku}"`,
          );
        }
      }
    }

    // If Category is being updated:
    if (dto.categoryId && dto.categoryId !== product.categoryId) {
      const category = await this.prisma.productCategory.findUnique({
        where: { id: dto.categoryId },
      });

      if (!category) {
        throw new NotFoundException(`Product category with ID ${dto.categoryId} not found`);
      }

      if (!category.isActive) {
        throw new BadRequestException(`Category "${category.name}" is inactive.`);
      }
    }

    let resolvedBrandId: string | null | undefined;
    if (dto.brandId !== undefined) {
      if (!dto.brandId) {
        resolvedBrandId = null;
      } else {
        const brandRow = await this.prisma.retailBrand.findUnique({ where: { id: dto.brandId } });
        if (!brandRow) {
          throw new NotFoundException(`Retail brand with ID ${dto.brandId} not found`);
        }
        if (!brandRow.isActive) {
          throw new BadRequestException(`Brand "${brandRow.name}" is inactive.`);
        }
        resolvedBrandId = dto.brandId;
      }
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        sku: dto.sku ? dto.sku.trim().toUpperCase() : undefined,
        barcode: dto.barcode !== undefined ? dto.barcode?.trim() || null : undefined,
        name: dto.name ? dto.name.trim() : undefined,
        categoryId: dto.categoryId,
        brandId: resolvedBrandId,
        brand: dto.brand !== undefined ? dto.brand?.trim() || null : undefined,
        variantName: dto.variantName !== undefined ? dto.variantName?.trim() || null : undefined,
        description: dto.description !== undefined ? dto.description?.trim() || null : undefined,
        unitOfMeasure: dto.unitOfMeasure !== undefined ? dto.unitOfMeasure?.trim().toUpperCase() || null : undefined,
        productType: dto.productType,
        colorCode: dto.colorCode !== undefined ? dto.colorCode?.trim() || null : undefined,
        isColorShade: dto.isColorShade !== undefined ? dto.isColorShade : undefined,
        costPrice: dto.costPrice !== undefined ? new Prisma.Decimal(dto.costPrice) : undefined,
        minStockLevel: dto.minStockLevel !== undefined ? dto.minStockLevel : undefined,
        isActive: dto.isActive !== undefined ? dto.isActive : undefined,
        updatedById: user.id,
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_UPDATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: updated.id,
      targetType: 'PRODUCT',
      details: {
        sku: updated.sku,
        changes: {
          name: dto.name,
          brand: dto.brand,
          barcode: dto.barcode,
        },
      },
    });

    return this.mapToResponse(updated);
  }

  async updatePrice(id: string, dto: UpdateProductPriceDto, user: CurrentUserDto): Promise<ProductResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    const oldPrice = Number(product.sellingPrice);
    const newPrice = Number(dto.sellingPrice);

    if (newPrice <= 0) {
      throw new BadRequestException('Selling price must be greater than zero');
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        sellingPrice: new Prisma.Decimal(newPrice),
        updatedById: user.id,
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_PRICE_UPDATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: updated.id,
      targetType: 'PRODUCT',
      details: {
        sku: updated.sku,
        previousPrice: oldPrice,
        newPrice: newPrice,
        reason: dto.reason.trim(),
      },
    });

    this.logger.log(
      `Product "${updated.name}" (${updated.sku}) selling price updated from LKR ${oldPrice} to LKR ${newPrice} by ${user.username}. Reason: ${dto.reason}`,
    );

    return this.mapToResponse(updated);
  }

  async toggleStatus(id: string, dto: ToggleProductStatusDto, user: CurrentUserDto): Promise<ProductResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        isActive: dto.isActive,
        updatedById: user.id,
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_STATUS_TOGGLE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: updated.id,
      targetType: 'PRODUCT',
      details: {
        sku: updated.sku,
        previousStatus: product.isActive,
        newStatus: updated.isActive,
      },
    });

    return this.mapToResponse(updated);
  }

  async delete(id: string, user: CurrentUserDto): Promise<{ success: boolean; message: string }> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        _count: {
          select: { movements: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    if (product._count.movements > 0) {
      throw new ConflictException(
        `Cannot delete product "${product.name}" (${product.sku}) because it has ${product._count.movements} stock movement ledger records. Deactivate the product instead.`,
      );
    }

    await this.prisma.product.delete({
      where: { id },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_DELETE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'PRODUCT',
      details: { sku: product.sku, name: product.name },
    });

    return {
      success: true,
      message: `Product "${product.name}" deleted successfully`,
    };
  }

  /**
   * Assigns a unique internal EAN-13 style barcode to the SKU when none exists, or validates an override.
   */
  async generateSkuBarcode(
    id: string,
    user: CurrentUserDto,
    opts?: { forceRegenerate?: boolean },
  ): Promise<GenerateProductBarcodeResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', `product_barcode_${id}`);

      const product = await tx.product.findUnique({
        where: { id },
        include: {
          category: { select: { id: true, name: true } },
        },
      });

      if (!product) {
        throw new NotFoundException(`Product with ID ${id} not found`);
      }

      if (product.barcode && !opts?.forceRegenerate) {
        return {
          product: this.mapToResponse(product),
          generated: false,
          barcode: product.barcode,
        };
      }

      let candidate: string | null = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        const rows = await tx.$queryRaw<{ nextval: string }[]>`
          SELECT nextval('retail_product_barcode_seq')::text AS nextval
        `;
        const seqText = rows[0]?.nextval;
        if (!seqText) {
          throw new BadRequestException('Barcode sequence is not initialized. Apply latest database migrations.');
        }
        const seq = Number(seqText);
        const nextCode = buildInternalSkuBarcodeFromSequence(seq);
        const clash = await tx.product.findFirst({
          where: {
            barcode: { equals: nextCode, mode: 'insensitive' },
            id: { not: id },
          },
        });
        if (!clash) {
          candidate = nextCode;
          break;
        }
      }

      if (!candidate) {
        throw new ConflictException('Unable to allocate a unique barcode after several attempts');
      }

      const updated = await tx.product.update({
        where: { id },
        data: {
          barcode: candidate,
          updatedById: user.id,
        },
        include: {
          category: { select: { id: true, name: true } },
        },
      });

      await this.auditService.logEvent({
        action: 'PRODUCT_BARCODE_GENERATE',
        status: 'SUCCESS',
        actorId: user.id,
        actorUsername: user.username,
        targetId: id,
        targetType: 'PRODUCT',
        details: {
          sku: updated.sku,
          barcode: candidate,
          forceRegenerate: Boolean(opts?.forceRegenerate),
        },
      });

      this.logger.log(`Generated SKU barcode ${candidate} for ${updated.sku} by ${user.username}`);
      return {
        product: this.mapToResponse(updated),
        generated: true,
        barcode: candidate,
      };
    });
  }

  async getStockLifecycle(id: string): Promise<ProductStockLifecycleResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        sku: true,
        productType: true,
        isActive: true,
        currentStock: true,
        minStockLevel: true,
        barcode: true,
        _count: { select: { movements: true } },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    const openingMovement = await this.prisma.inventoryMovement.findFirst({
      where: { productId: id, movementType: OPENING_STOCK_MOVEMENT },
      select: { id: true },
    });

    const unitMetrics = await this.retailUnitsService.getProductMetrics(product.id);

    const lifecycle = deriveProductStockLifecycle({
      productType: product.productType,
      isActive: product.isActive,
      currentStock: unitMetrics.usesSerializedUnits
        ? unitMetrics.physicalOnHand
        : product.currentStock,
      minStockLevel: product.minStockLevel,
      barcode: product.barcode,
      movementCount: product._count.movements,
      openingStockRecorded: Boolean(openingMovement),
    });

    let posSellable = lifecycle.posSellable;
    const hints = [...lifecycle.hints];
    if (unitMetrics.usesSerializedUnits && product.productType === 'RETAIL') {
      posSellable = product.isActive && unitMetrics.availableStock > 0;
      if (unitMetrics.unverifiedStock > 0) {
        hints.push(`${unitMetrics.unverifiedStock} unit(s) await verification before sale.`);
      }
      if (unitMetrics.availableStock <= 0 && unitMetrics.physicalOnHand > 0) {
        hints.push('No verified sellable units; complete label verification.');
      }
    }

    return {
      productId: product.id,
      sku: product.sku,
      status: lifecycle.status,
      posSellable,
      requiresOpeningStock: lifecycle.requiresOpeningStock,
      hasCatalogBarcode: lifecycle.hasCatalogBarcode,
      movementCount: lifecycle.movementCount,
      hints,
      serializedMetrics: unitMetrics.usesSerializedUnits
        ? {
            physicalOnHand: unitMetrics.physicalOnHand,
            availableStock: unitMetrics.availableStock,
            reservedStock: unitMetrics.reservedStock,
            unverifiedStock: unitMetrics.unverifiedStock,
            usesSerializedUnits: true,
          }
        : undefined,
    };
  }

  private resolveBarcodeInput(raw?: string | null): string | null {
    if (raw === undefined || raw === null) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const validation = validateRetailBarcodeForStorage(trimmed);
    if (!validation.valid) {
      throw new BadRequestException(validation.message ?? 'Invalid retail barcode');
    }
    return validation.normalized;
  }

  private mapToResponse(p: any): ProductResponseDto {
    const currentStock = p.currentStock ?? 0;
    const minStockLevel = p.minStockLevel ?? 5;
    const isOutOfStock = currentStock <= 0;
    const isLowStock = currentStock <= minStockLevel;

    const catCode = p.category?.categoryCode != null ? formatBarcodeSegment(p.category.categoryCode, 4) : null;
    const brCode = (p.retailBrand?.brandCode ?? null) != null ? formatBarcodeSegment(p.retailBrand.brandCode, 4) : null;
    const prodCode = p.retailProductCode != null ? formatBarcodeSegment(p.retailProductCode, 4) : null;
    const structuredBarcode = (catCode && brCode && prodCode) ? `${catCode}-${brCode}-${prodCode}` : null;

    const units: Array<{ lifecycle: string; verifiedAt?: Date | null; expiryDate?: Date | null }> =
      p.retailUnits ?? [];
    const serializedUnitCount = units.length || (p._count?.retailUnits ?? 0);
    const soldUnitCount = units.filter((u) => u.lifecycle === 'SOLD').length;
    const availableUnitCount = units.filter((u) => u.lifecycle === 'VERIFIED_AVAILABLE').length;
    const verifiedUnitCount = units.filter(
      (u) => u.lifecycle !== 'UNVERIFIED' && u.lifecycle !== 'SOLD',
    ).length;

    return {
      id: p.id,
      sku: p.sku,
      barcode: p.barcode ?? structuredBarcode,
      structuredBarcode,
      serializedUnitCount,
      verifiedUnitCount,
      availableUnitCount,
      soldUnitCount,
      name: p.name,
      category: {
        id: p.category.id,
        name: p.category.name,
        categoryCode: p.category.categoryCode ?? null,
      },
      brand: p.retailBrand?.name ?? p.brand ?? null,
      brandId: p.brandId ?? null,
      retailBrand: p.retailBrand
        ? {
            id: p.retailBrand.id,
            name: p.retailBrand.name,
            brandCode: p.retailBrand.brandCode ?? null,
          }
        : null,
      retailProductCode: p.retailProductCode ?? null,
      variantName: p.variantName ?? null,
      description: p.description,
      unitOfMeasure: p.unitOfMeasure,
      sellingPrice: Number(p.sellingPrice),
      costPrice: p.costPrice !== null && p.costPrice !== undefined ? Number(p.costPrice) : null,
      minStockLevel,
      currentStock,
      retailStock: p.retailStock ?? 0,
      dayToDayStock: p.dayToDayStock ?? 0,
      colorLabStock: p.colorLabStock ?? 0,
      isLowStock,
      isOutOfStock,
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
