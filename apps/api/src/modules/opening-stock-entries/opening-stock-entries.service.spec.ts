import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ProductSerializationMode, ProductType } from '@prisma/client';
import { OpeningStockEntriesService } from './opening-stock-entries.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { RetailUnitsService } from '@/modules/retail-units/retail-units.service';

describe('OpeningStockEntriesService', () => {
  let service: OpeningStockEntriesService;
  const prisma = {
    product: { findUnique: jest.fn() },
    inventoryMovement: { count: jest.fn() },
    retailInventoryUnit: { count: jest.fn() },
    openingStockEntry: { findFirst: jest.fn(), create: jest.fn() },
    $queryRaw: jest.fn(),
  };
  const retailUnits = { recomputeProductStockCache: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OpeningStockEntriesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { logEvent: jest.fn() } },
        { provide: RetailUnitsService, useValue: retailUnits },
      ],
    }).compile();
    service = module.get(OpeningStockEntriesService);
    jest.clearAllMocks();
  });

  it('rejects inactive product', async () => {
    prisma.product.findUnique.mockResolvedValue({
      id: 'p1',
      productType: ProductType.RETAIL,
      isActive: false,
      serializationMode: ProductSerializationMode.LEGACY_QTY,
    });
    await expect(
      service.createDraft({ productId: 'p1', quantity: 5 }, { id: 'u1', username: 'a' } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects when movements already exist', async () => {
    prisma.product.findUnique.mockResolvedValue({
      id: 'p1',
      productType: ProductType.RETAIL,
      isActive: true,
      serializationMode: ProductSerializationMode.LEGACY_QTY,
    });
    prisma.inventoryMovement.count.mockResolvedValue(2);
    await expect(
      service.createDraft({ productId: 'p1', quantity: 5 }, { id: 'u1', username: 'a' } as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows draft creation with specified InventoryType (DAY_TO_DAY, COLOR_LAB, RETAIL)', async () => {
    prisma.product.findUnique.mockResolvedValue({
      id: 'p1',
      sku: 'SHAM-001',
      name: 'Adidas Green',
      sellingPrice: 2500,
      costPrice: 1800,
      isActive: true,
      serializationMode: ProductSerializationMode.LEGACY_QTY,
    });
    prisma.inventoryMovement.count.mockResolvedValue(0);
    prisma.openingStockEntry.findFirst.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([{ nextval: '1' }]);
    prisma.openingStockEntry.create.mockResolvedValue({
      id: 'osk-1',
      entryNumber: 'OSK-00001',
      productId: 'p1',
      inventoryType: 'DAY_TO_DAY',
      status: 'DRAFT',
      quantity: 20,
      unitCost: 1800,
      branchId: 'MAIN',
      openingDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      product: { id: 'p1', sku: 'SHAM-001', name: 'Adidas Green', sellingPrice: 2500 },
    });

    const res = await service.createDraft(
      { productId: 'p1', quantity: 20, inventoryType: 'DAY_TO_DAY' as any, unitCost: 1800 },
      { id: 'u1', username: 'admin' } as any,
    );

    expect(res.inventoryType).toBe('DAY_TO_DAY');
    expect(res.quantity).toBe(20);
    expect(res.unitCost).toBe(1800);
    expect(res.product?.sellingPrice).toBe(2500);
  });

  it('rejects duplicate draft if an opening stock draft already exists for the same inventory type', async () => {
    prisma.product.findUnique.mockResolvedValue({
      id: 'p1',
      isActive: true,
      serializationMode: ProductSerializationMode.LEGACY_QTY,
    });
    prisma.inventoryMovement.count.mockResolvedValue(0);
    prisma.openingStockEntry.findFirst.mockResolvedValue({
      id: 'osk-existing',
      entryNumber: 'OSK-00001',
      status: 'DRAFT',
    });

    await expect(
      service.createDraft(
        { productId: 'p1', quantity: 50, inventoryType: 'RETAIL' as any },
        { id: 'u1', username: 'admin' } as any,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});