import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ProductsService } from './products.service';
import { RetailUnitsService } from '@/modules/retail-units/retail-units.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: any;
  let auditService: any;

  const mockUser: CurrentUserDto = {
    id: 'user-stock-1',
    username: 'stockkeeper',
    fullName: 'Stock Keeper',
    email: 'stockkeeper@hairavenue.local',
    isActive: true,
    roles: ['STOCK_KEEPER'],
    permissions: ['products.create', 'products.update', 'products.manage_prices', 'products.read'],
  };

  const mockCategory = {
    id: 'cat-uuid-1',
    name: 'Hair Shampoos',
    isActive: true,
  };

  const mockProduct = {
    id: 'prod-uuid-1',
    sku: 'SHAM-001',
    barcode: '8901234567890',
    name: "L'Oréal Expert Shampoo 250ml",
    categoryId: 'cat-uuid-1',
    brand: "L'Oréal",
    description: 'Repair shampoo',
    unitOfMeasure: 'BOTTLE',
    sellingPrice: new Prisma.Decimal('4500.00'),
    costPrice: new Prisma.Decimal('3200.00'),
    minStockLevel: 5,
    currentStock: 25,
    isActive: true,
    productType: 'RETAIL',
    colorCode: null,
    isColorShade: false,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    category: mockCategory,
  };

  beforeEach(async () => {
    prisma = {
      product: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      productCategory: {
        findUnique: jest.fn(),
      },
      retailBrand: {
        findFirst: jest.fn().mockResolvedValue({ id: 'brand-uuid-1', name: "L'Oréal", brandCode: 1 }),
      },
      retailInventoryUnit: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      inventoryMovement: {
        count: jest.fn(),
        findFirst: jest.fn(),
      },
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
      $queryRaw: jest.fn(),
      $executeRawUnsafe: jest.fn(),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const retailUnitsService = {
      getProductMetrics: jest.fn().mockResolvedValue({
        productId: 'prod-uuid-1',
        physicalOnHand: 25,
        availableStock: 0,
        reservedStock: 0,
        unverifiedStock: 0,
        quarantinedStock: 0,
        currentStockCache: 25,
        usesSerializedUnits: false,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
        { provide: RetailUnitsService, useValue: retailUnitsService },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a product with uppercase normalized SKU', async () => {
      prisma.product.findFirst.mockResolvedValue(null);
      prisma.productCategory.findUnique.mockResolvedValue(mockCategory);
      prisma.product.create.mockResolvedValue(mockProduct);
      prisma.$queryRaw.mockResolvedValue([{ nextval: '1' }]);

      const result = await service.create(
        {
          sku: '  sham-001  ',
          barcode: '8901234567890',
          name: "L'Oréal Expert Shampoo 250ml",
          categoryId: 'cat-uuid-1',
          brandId: 'brand-uuid-1',
          sellingPrice: 4500.0,
        },
        mockUser,
      );

      expect(prisma.product.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            sku: 'SHAM-001',
            sellingPrice: expect.any(Prisma.Decimal),
          }),
        }),
      );
      expect(result.sku).toBe('SHAM-001');
      expect(result.sellingPrice).toBe(4500.0);
    });

    it('should throw ConflictException if SKU already exists', async () => {
      prisma.product.findFirst.mockResolvedValueOnce(mockProduct);

      await expect(
        service.create(
          {
            sku: 'SHAM-001',
            name: 'Another Shampoo',
            categoryId: 'cat-uuid-1',
            sellingPrice: 3000,
          },
          mockUser,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException if category is inactive', async () => {
      prisma.product.findFirst.mockResolvedValue(null);
      prisma.productCategory.findUnique.mockResolvedValue({
        ...mockCategory,
        isActive: false,
      });

      await expect(
        service.create(
          {
            sku: 'SHAM-NEW',
            name: 'New Product',
            categoryId: 'cat-uuid-1',
            sellingPrice: 1000,
          },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updatePrice', () => {
    it('should update selling price with mandatory justification audit', async () => {
      prisma.product.findUnique.mockResolvedValue(mockProduct);
      prisma.product.update.mockResolvedValue({
        ...mockProduct,
        sellingPrice: new Prisma.Decimal('4800.00'),
      });

      const result = await service.updatePrice(
        'prod-uuid-1',
        {
          sellingPrice: 4800.0,
          reason: 'Supplier price hike',
        },
        mockUser,
      );

      expect(result.sellingPrice).toBe(4800.0);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PRODUCT_PRICE_UPDATE',
          status: 'SUCCESS',
        }),
      );
    });
  });

  describe('delete', () => {
    it('should block deletion if inventory movements exist', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...mockProduct,
        _count: { movements: 5 },
      });

      await expect(service.delete('prod-uuid-1', mockUser)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('lookup', () => {
    it('should find a product by exact barcode match', async () => {
      prisma.product.findFirst.mockResolvedValue(mockProduct);

      const result = await service.lookup('8901234567890');
      expect(result).toBeDefined();
      expect(result.barcode).toBe('8901234567890');
    });

    it('should throw NotFoundException if product not found', async () => {
      prisma.product.findFirst.mockResolvedValue(null);

      await expect(service.lookup('UNKNOWN-999')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getStockLifecycle', () => {
    it('reports awaiting opening stock for new retail SKU', async () => {
      prisma.product.findUnique.mockResolvedValue({
        id: 'prod-uuid-1',
        sku: 'SHAM-001',
        productType: 'RETAIL',
        isActive: true,
        currentStock: 0,
        minStockLevel: 5,
        barcode: null,
        _count: { movements: 0 },
      });
      prisma.inventoryMovement.findFirst.mockResolvedValue(null);

      const result = await service.getStockLifecycle('prod-uuid-1');
      expect(result.status).toBe('AWAITING_OPENING_STOCK');
      expect(result.posSellable).toBe(false);
    });
  });

  describe('generateSkuBarcode', () => {
    it('returns existing barcode without regenerating', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...mockProduct,
        category: mockCategory,
      });

      const result = await service.generateSkuBarcode('prod-uuid-1', mockUser);
      expect(result.generated).toBe(false);
      expect(result.barcode).toBe('8901234567890');
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });
  });
});
