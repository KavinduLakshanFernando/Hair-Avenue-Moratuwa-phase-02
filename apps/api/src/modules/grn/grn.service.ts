import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  GrnStatus,
  InventoryMovementType,
  InventoryType,
  Prisma,
  ProductSerializationMode,
  SupplierInvoiceStatus,
  SupplierStatus,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { RetailUnitsService } from '@/modules/retail-units/retail-units.service';
import { mintRetailUnitsInTransaction } from '@/modules/retail-units/utils/retail-unit-mint.util';
import {
  CancelGrnDto,
  ConfirmGrnDto,
  CreateGrnDto,
  GrnResponseDto,
  PaginatedGrnResponseDto,
  UpdateGrnDto,
} from './dto/grn.dto';

@Injectable()
export class GrnService {
  private readonly logger = new Logger(GrnService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly retailUnitsService: RetailUnitsService,
  ) {}

  private async nextGrnNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('grn_number_seq')::text AS nextval
    `;
    const seq = (Array.isArray(result) && result[0]?.nextval) ? result[0].nextval : '1';
    return `GRN-${seq.padStart(5, '0')}`;
  }

  private async nextMovementNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('inventory_movement_number_seq')::text AS nextval
    `;
    const seq = (Array.isArray(result) && result[0]?.nextval) ? result[0].nextval : '1';
    return `MOV-${seq.padStart(5, '0')}`;
  }

  private async nextSupplierInvoiceCode(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('supplier_invoice_code_seq')::text AS nextval
    `;
    const seq = (Array.isArray(result) && result[0]?.nextval) ? result[0].nextval : '1';
    return `SINV-${seq.padStart(5, '0')}`;
  }

  private map(row: any): GrnResponseDto {
    const allUnits = (row.units || []).map((u: any) => ({
      id: u.id,
      unitCode: u.unitCode,
      unitBarcode: u.unitBarcode,
      unitSequence: u.unitSequence != null ? Number(u.unitSequence) : undefined,
      lifecycle: u.lifecycle,
      sellingPrice: u.product?.sellingPrice != null ? Number(u.product.sellingPrice) : undefined,
      productName: u.product?.name,
      sku: u.product?.sku,
    }));

    const items = (row.items || []).map((item: any) => {
      const itemUnits = allUnits.filter((u: any) =>
        item.units?.some((iu: any) => iu.id === u.id) ||
        (item.id && u.grnItemId === item.id)
      );

      return {
        id: item.id,
        grnId: item.grnId,
        productId: item.productId,
        product: item.product
          ? {
              id: item.product.id,
              sku: item.product.sku,
              name: item.product.name,
              sellingPrice: item.product.sellingPrice != null ? Number(item.product.sellingPrice) : undefined,
              categoryName: item.product.category?.name ?? null,
              brandName: item.product.retailBrand?.name ?? item.product.brand ?? null,
            }
          : undefined,
        inventoryType: item.inventoryType ?? InventoryType.RETAIL,
        quantityReceived: item.quantityReceived,
        unitCost: Number(item.unitCost),
        totalCost: Number(item.totalCost),
        batchCode: item.batchCode,
        expiryDate: item.expiryDate ? item.expiryDate.toISOString().slice(0, 10) : null,
        notes: item.notes,
        unitCount: itemUnits.length,
        units: itemUnits.length > 0 ? itemUnits : undefined,
      };
    });

    const supplierInvoice = row.supplierInvoices && row.supplierInvoices.length > 0 ? row.supplierInvoices[0] : null;

    return {
      id: row.id,
      grnNumber: row.grnNumber,
      supplierId: row.supplierId,
      supplier: row.supplier
        ? {
            id: row.supplier.id,
            supplierCode: row.supplier.supplierCode,
            name: row.supplier.name,
            phone: row.supplier.phone,
          }
        : undefined,
      supplierInvoiceNumber: row.supplierInvoiceNumber,
      receivedDate: row.receivedDate.toISOString().slice(0, 10),
      status: row.status,
      branchId: row.branchId,
      totalAmount: Number(row.totalAmount),
      notes: row.notes,
      createdById: row.createdById,
      createdByName: row.createdBy?.fullName,
      confirmedById: row.confirmedById,
      confirmedByName: row.confirmedBy?.fullName,
      confirmedAt: row.confirmedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      items,
      totalSerializedUnits: allUnits.length,
      units: allUnits.length > 0 ? allUnits : undefined,
      supplierInvoiceId: supplierInvoice?.id ?? null,
    };
  }

  async createDraft(dto: CreateGrnDto, user: CurrentUserDto): Promise<GrnResponseDto> {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one line item is required to create a GRN');
    }

    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) {
      throw new NotFoundException('Supplier not found');
    }
    if (supplier.status !== SupplierStatus.ACTIVE) {
      throw new BadRequestException(`Supplier "${supplier.name}" is inactive`);
    }

    // Validate products existence & calculate subtotals
    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { category: true, retailBrand: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of dto.items) {
      const prod = productMap.get(item.productId);
      if (!prod) {
        throw new BadRequestException(`Product with ID "${item.productId}" not found`);
      }
      if (!prod.isActive) {
        throw new BadRequestException(`Product "${prod.name}" (${prod.sku}) is inactive`);
      }
    }

    let grandTotal = new Prisma.Decimal(0);
    const itemRecords = dto.items.map((item) => {
      const lineCost = new Prisma.Decimal(item.unitCost).mul(item.quantityReceived);
      grandTotal = grandTotal.add(lineCost);
      return {
        productId: item.productId,
        inventoryType: item.inventoryType ?? InventoryType.RETAIL,
        quantityReceived: item.quantityReceived,
        unitCost: new Prisma.Decimal(item.unitCost),
        totalCost: lineCost,
        batchCode: item.batchCode?.trim() || null,
        expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
        notes: item.notes?.trim() || null,
      };
    });

    const receivedDate = dto.receivedDate ? new Date(dto.receivedDate) : new Date();

    const created = await this.prisma.$transaction(async (tx) => {
      const grnNumber = await this.nextGrnNumber(tx);
      return tx.goodsReceivedNote.create({
        data: {
          grnNumber,
          supplierId: dto.supplierId,
          supplierInvoiceNumber: dto.supplierInvoiceNumber?.trim() || null,
          receivedDate,
          branchId: dto.branchId?.trim() || 'MAIN',
          totalAmount: grandTotal,
          notes: dto.notes?.trim() || null,
          status: GrnStatus.DRAFT,
          createdById: user.id,
          items: {
            create: itemRecords,
          },
        },
        include: {
          supplier: true,
          createdBy: { select: { id: true, fullName: true } },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                  sellingPrice: true,
                  category: { select: { name: true } },
                  retailBrand: { select: { name: true } },
                  brand: true,
                },
              },
            },
          },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'GRN_DRAFT_CREATED',
      status: 'SUCCESS',
      targetType: 'GOODS_RECEIVED_NOTE',
      targetId: created.id,
      actorId: user.id,
      details: {
        grnNumber: created.grnNumber,
        itemCount: created.items.length,
        supplierName: supplier.name,
      },
    });

    return this.map(created);
  }

  async updateDraft(id: string, dto: UpdateGrnDto, user: CurrentUserDto): Promise<GrnResponseDto> {
    const existing = await this.prisma.goodsReceivedNote.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!existing) {
      throw new NotFoundException('GRN not found');
    }
    if (existing.status !== GrnStatus.DRAFT) {
      throw new ConflictException(`Only DRAFT GRNs can be edited. Current status: ${existing.status}`);
    }

    if (dto.supplierId) {
      const supplier = await this.prisma.supplier.findUnique({ where: { id: dto.supplierId } });
      if (!supplier || supplier.status !== SupplierStatus.ACTIVE) {
        throw new BadRequestException('Invalid or inactive supplier');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      let grandTotal = existing.totalAmount;

      if (dto.items && dto.items.length > 0) {
        const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
        const products = await tx.product.findMany({ where: { id: { in: productIds } } });
        const productMap = new Map(products.map((p) => [p.id, p]));

        grandTotal = new Prisma.Decimal(0);
        const itemRecords = dto.items.map((item) => {
          const prod = productMap.get(item.productId);
          if (!prod) {
            throw new BadRequestException(`Product with ID "${item.productId}" not found`);
          }
          const lineCost = new Prisma.Decimal(item.unitCost).mul(item.quantityReceived);
          grandTotal = grandTotal.add(lineCost);
          return {
            grnId: id,
            productId: item.productId,
            inventoryType: item.inventoryType ?? InventoryType.RETAIL,
            quantityReceived: item.quantityReceived,
            unitCost: new Prisma.Decimal(item.unitCost),
            totalCost: lineCost,
            batchCode: item.batchCode?.trim() || null,
            expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
            notes: item.notes?.trim() || null,
          };
        });

        await tx.grnItem.deleteMany({ where: { grnId: id } });
        await tx.grnItem.createMany({ data: itemRecords });
      }

      const updated = await tx.goodsReceivedNote.update({
        where: { id },
        data: {
          supplierId: dto.supplierId ?? undefined,
          supplierInvoiceNumber: dto.supplierInvoiceNumber !== undefined ? dto.supplierInvoiceNumber?.trim() || null : undefined,
          receivedDate: dto.receivedDate ? new Date(dto.receivedDate) : undefined,
          branchId: dto.branchId?.trim() || undefined,
          notes: dto.notes !== undefined ? dto.notes?.trim() || null : undefined,
          totalAmount: grandTotal,
        },
        include: {
          supplier: true,
          createdBy: { select: { id: true, fullName: true } },
          confirmedBy: { select: { id: true, fullName: true } },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                  sellingPrice: true,
                  category: { select: { name: true } },
                  retailBrand: { select: { name: true } },
                  brand: true,
                },
              },
            },
          },
        },
      });

      return this.map(updated);
    });
  }

  async cancelDraft(id: string, dto: CancelGrnDto, user: CurrentUserDto): Promise<GrnResponseDto> {
    const existing = await this.prisma.goodsReceivedNote.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('GRN not found');
    }
    if (existing.status !== GrnStatus.DRAFT) {
      throw new ConflictException(`Only DRAFT GRNs can be cancelled. Current status: ${existing.status}`);
    }

    const cancelled = await this.prisma.goodsReceivedNote.update({
      where: { id },
      data: {
        status: GrnStatus.CANCELLED,
        notes: existing.notes ? `${existing.notes} | CANCELLED: ${dto.reason}` : `CANCELLED: ${dto.reason}`,
      },
      include: {
        supplier: true,
        createdBy: { select: { id: true, fullName: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                sellingPrice: true,
                category: { select: { name: true } },
                retailBrand: { select: { name: true } },
                brand: true,
              },
            },
          },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'GRN_DRAFT_CANCELLED',
      status: 'SUCCESS',
      targetType: 'GOODS_RECEIVED_NOTE',
      targetId: id,
      actorId: user.id,
      details: {
        grnNumber: existing.grnNumber,
        reason: dto.reason,
      },
    });

    return this.map(cancelled);
  }

  async list(
    page = 1,
    limit = 20,
    supplierId?: string,
    status?: GrnStatus,
    search?: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<PaginatedGrnResponseDto> {
    const where: Prisma.GoodsReceivedNoteWhereInput = {};

    if (supplierId) {
      where.supplierId = supplierId;
    }
    if (status) {
      where.status = status;
    }
    if (fromDate || toDate) {
      where.receivedDate = {};
      if (fromDate) where.receivedDate.gte = new Date(fromDate);
      if (toDate) where.receivedDate.lte = new Date(toDate);
    }
    if (search?.trim()) {
      const q = search.trim();
      where.OR = [
        { grnNumber: { contains: q, mode: 'insensitive' } },
        { supplierInvoiceNumber: { contains: q, mode: 'insensitive' } },
        { supplier: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.goodsReceivedNote.count({ where }),
      this.prisma.goodsReceivedNote.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          supplier: true,
          createdBy: { select: { id: true, fullName: true } },
          confirmedBy: { select: { id: true, fullName: true } },
          supplierInvoices: { select: { id: true } },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                  sellingPrice: true,
                  category: { select: { name: true } },
                  retailBrand: { select: { name: true } },
                  brand: true,
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      items: items.map((i) => this.map(i)),
      total,
      page,
      limit,
    };
  }

  async getById(id: string): Promise<GrnResponseDto> {
    const row = await this.prisma.goodsReceivedNote.findUnique({
      where: { id },
      include: {
        supplier: true,
        createdBy: { select: { id: true, fullName: true } },
        confirmedBy: { select: { id: true, fullName: true } },
        supplierInvoices: { select: { id: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                sellingPrice: true,
                category: { select: { name: true } },
                retailBrand: { select: { name: true } },
                brand: true,
              },
            },
            units: {
              select: {
                id: true,
                unitCode: true,
                unitBarcode: true,
                unitSequence: true,
                lifecycle: true,
                product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
              },
              orderBy: { unitSequence: 'asc' },
              take: 1000,
            },
          },
        },
        units: {
          select: {
            id: true,
            unitCode: true,
            unitBarcode: true,
            unitSequence: true,
            lifecycle: true,
            grnItemId: true,
            product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
          },
          orderBy: { unitSequence: 'asc' },
          take: 2000,
        },
      },
    });

    if (!row) {
      throw new NotFoundException('GRN not found');
    }

    return this.map(row);
  }

  async confirm(id: string, dto: ConfirmGrnDto, user: CurrentUserDto): Promise<GrnResponseDto> {
    // 1. Idempotency Check
    if (dto.idempotencyKey) {
      const byKey = await this.prisma.goodsReceivedNote.findFirst({
        where: { idempotencyKey: dto.idempotencyKey, status: GrnStatus.CONFIRMED },
        include: {
          supplier: true,
          createdBy: { select: { id: true, fullName: true } },
          confirmedBy: { select: { id: true, fullName: true } },
          supplierInvoices: { select: { id: true } },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                  sellingPrice: true,
                  category: { select: { name: true } },
                  retailBrand: { select: { name: true } },
                  brand: true,
                },
              },
              units: {
                select: {
                  id: true,
                  unitCode: true,
                  unitBarcode: true,
                  unitSequence: true,
                  lifecycle: true,
                  product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
                },
                take: 1000,
              },
            },
          },
          units: {
            select: {
              id: true,
              unitCode: true,
              unitBarcode: true,
              unitSequence: true,
              lifecycle: true,
              grnItemId: true,
              product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
            },
            take: 2000,
          },
        },
      });
      if (byKey) {
        this.logger.log(`Idempotent hit for GRN ${byKey.grnNumber}`);
        return this.map(byKey);
      }
    }

    return this.prisma.$transaction(
      async (tx) => {
        // 2. Fetch and Lock GRN
        const grn = await tx.goodsReceivedNote.findUnique({
          where: { id },
          include: {
            supplier: true,
            items: true,
          },
        });
        if (!grn) {
          throw new NotFoundException('GRN not found');
        }
        if (grn.status !== GrnStatus.DRAFT) {
          throw new ConflictException(`Only DRAFT GRNs can be confirmed. Current status: ${grn.status}`);
        }
        if (!grn.items || grn.items.length === 0) {
          throw new BadRequestException('Cannot confirm GRN with zero items');
        }

        // 3. Concurrency Protection: Acquire PostgreSQL advisory locks on all affected products
        const uniqueProductIds = Array.from(new Set(grn.items.map((i) => i.productId)));
        for (const prodId of uniqueProductIds) {
          await tx.$executeRawUnsafe(
            'SELECT pg_advisory_xact_lock(hashtext($1))',
            `product_stock_${prodId}`,
          );
        }

        // 4. Process each received item
        for (const item of grn.items) {
          const product = await tx.product.findUnique({
            where: { id: item.productId },
          });
          if (!product) {
            throw new BadRequestException(`Product with ID "${item.productId}" not found`);
          }
          if (!product.isActive) {
            throw new BadRequestException(`Product "${product.name}" (${product.sku}) is inactive`);
          }

          const balanceBefore = product.currentStock;
          const balanceAfter = product.currentStock + item.quantityReceived;

          // Branch stock update depending on inventoryType
          let retailStockDelta = 0;
          let dayToDayStockDelta = 0;
          let colorLabStockDelta = 0;

          if (item.inventoryType === InventoryType.RETAIL) {
            retailStockDelta = item.quantityReceived;
          } else if (item.inventoryType === InventoryType.DAY_TO_DAY) {
            dayToDayStockDelta = item.quantityReceived;
          } else if (item.inventoryType === InventoryType.COLOR_LAB) {
            colorLabStockDelta = item.quantityReceived;
          }

          // Update product balances
          await tx.product.update({
            where: { id: product.id },
            data: {
              currentStock: balanceAfter,
              retailStock: product.retailStock + retailStockDelta,
              dayToDayStock: product.dayToDayStock + dayToDayStockDelta,
              colorLabStock: product.colorLabStock + colorLabStockDelta,
              costPrice: item.unitCost, // Update latest cost price
              serializationMode:
                item.inventoryType === InventoryType.RETAIL &&
                product.serializationMode === ProductSerializationMode.LEGACY_QTY
                  ? ProductSerializationMode.SERIALIZED_PENDING_VERIFICATION
                  : undefined,
              updatedById: user.id,
            },
          });

          // Post Inventory Movement
          const movementNumber = await this.nextMovementNumber(tx);
          await tx.inventoryMovement.create({
            data: {
              movementNumber,
              productId: product.id,
              movementType: InventoryMovementType.GRN_RECEIPT,
              inventoryType: item.inventoryType,
              quantity: item.quantityReceived,
              quantityDelta: item.quantityReceived,
              balanceBefore,
              balanceAfter,
              sourceType: 'GRN',
              sourceReference: grn.grnNumber,
              unitCost: item.unitCost,
              reason: dto.reason?.trim() || `GRN ${grn.grnNumber} receipt (${item.inventoryType})`,
              operatorId: user.id,
              grnId: grn.id,
            },
          });

          // If RETAIL: Mint physical serialized units with structured barcode
          if (item.inventoryType === InventoryType.RETAIL) {
            await mintRetailUnitsInTransaction(tx, {
              productId: product.id,
              quantity: item.quantityReceived,
              inventoryType: InventoryType.RETAIL,
              purchaseCostSnapshot: item.unitCost,
              batchCode: item.batchCode,
              expiryDate: item.expiryDate,
              branchId: grn.branchId,
              grnId: grn.id,
              grnItemId: item.id,
              reason: `GRN ${grn.grnNumber} item ${item.id}`,
              actorId: user.id,
            });

            // Recompute product stock cache
            await this.retailUnitsService.recomputeProductStockCache(tx, product.id);
          }
        }

        // 5. Optional Accounts Payable (Supplier Invoice) Integration
        if (dto.createSupplierInvoice) {
          const invoiceNumber = grn.supplierInvoiceNumber?.trim() || `BILL-${grn.grnNumber}`;
          const existingInvoice = await tx.supplierInvoice.findUnique({
            where: {
              unique_supplier_invoice_number: {
                supplierId: grn.supplierId,
                invoiceNumber,
              },
            },
          });

          if (existingInvoice) {
            await tx.supplierInvoice.update({
              where: { id: existingInvoice.id },
              data: { grnId: grn.id },
            });
          } else {
            const referenceCode = await this.nextSupplierInvoiceCode(tx);
            const invoiceDate = grn.receivedDate;
            const dueDate = dto.supplierInvoiceDueDate
              ? new Date(dto.supplierInvoiceDueDate)
              : new Date(invoiceDate.getTime() + (grn.supplier.creditPeriodDays || 30) * 86400000);

            await tx.supplierInvoice.create({
              data: {
                supplierId: grn.supplierId,
                invoiceNumber,
                referenceCode,
                invoiceDate,
                dueDate,
                totalAmount: grn.totalAmount,
                paidAmount: new Prisma.Decimal(0),
                outstandingAmount: grn.totalAmount,
                status: SupplierInvoiceStatus.UNPAID,
                notes: `Auto-generated from GRN ${grn.grnNumber}`,
                grnId: grn.id,
                createdById: user.id,
              },
            });
          }
        }

        // 6. Update GRN to CONFIRMED
        const confirmed = await tx.goodsReceivedNote.update({
          where: { id },
          data: {
            status: GrnStatus.CONFIRMED,
            idempotencyKey: dto.idempotencyKey ?? grn.idempotencyKey,
            confirmedById: user.id,
            confirmedAt: new Date(),
          },
          include: {
            supplier: true,
            createdBy: { select: { id: true, fullName: true } },
            confirmedBy: { select: { id: true, fullName: true } },
            supplierInvoices: { select: { id: true } },
            items: {
              include: {
                product: {
                  select: {
                    id: true,
                    sku: true,
                    name: true,
                    sellingPrice: true,
                    category: { select: { name: true } },
                    retailBrand: { select: { name: true } },
                    brand: true,
                  },
                },
                units: {
                  select: {
                    id: true,
                    unitCode: true,
                    unitBarcode: true,
                    unitSequence: true,
                    lifecycle: true,
                    product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
                  },
                  take: 1000,
                },
              },
            },
            units: {
              select: {
                id: true,
                unitCode: true,
                unitBarcode: true,
                unitSequence: true,
                lifecycle: true,
                grnItemId: true,
                product: { select: { id: true, sku: true, name: true, sellingPrice: true } },
              },
              take: 2000,
            },
          },
        });

        // 7. Audit Logging
        await this.auditService.logEvent({
          action: 'GRN_CONFIRMED',
          status: 'SUCCESS',
          targetType: 'GOODS_RECEIVED_NOTE',
          targetId: confirmed.id,
          actorId: user.id,
          details: {
            grnNumber: confirmed.grnNumber,
            itemCount: confirmed.items.length,
            totalAmount: Number(confirmed.totalAmount),
            serializedUnitsMinted: confirmed.units.length,
          },
        });

        return this.map(confirmed);
      },
      {
        timeout: 30000, // 30 seconds for batch unit minting
      },
    );
  }
}
