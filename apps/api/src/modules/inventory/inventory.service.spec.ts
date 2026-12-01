import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, InventoryMovementType, ProductType, StockAdjustmentType } from '@prisma/client';
import { InventoryService } from './inventory.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { StockAdjustmentDirection } from './dto/create-stock-adjustment.dto';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

describe('InventoryService', () => {
  let service: InventoryService;
  let prisma: any;
  let auditService: any;

  const mockUser: CurrentUserDto = {
    id: 'user-stock-1',
    username: 'stockkeeper',
    fullName: 'Stock Keeper',
    email: 'stockkeeper@hairavenue.local',
    isActive: true,
    roles: ['STOCK_KEEPER'],
    permissions: ['inventory.opening_stock', 'inventory.adjust', 'inventory.stock_count', 'inventory.read'],
  };

  const mockProduct = {
    id: 'prod-uuid-1',
    sku: 'SHAM-001',
    name: "L'Oréal Expert Shampoo 250ml",
    productType: ProductType.SALON_USE,
    serializationMode: 'LEGACY_QTY',
    currentStock: 20,
    costPrice: new Prisma.Decimal('3200.00'),
    sellingPrice: new Prisma.Decimal('4500.00'),
    minStockLevel: 5,
    isActive: true,
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (callback) => {
        return callback(prisma);
      }),
      $queryRaw: jest.fn().mockResolvedValue([{ nextval: '1' }]),
      $executeRawUnsafe: jest.fn().mockResolvedValue(undefined),
      product: {
        findUnique: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
        findMany: jest.fn(),
      },
      inventoryMovement: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      stockAdjustment: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
      retailInventoryUnit: {
        count: jest.fn().mockResolvedValue(0),
      },
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('registerOpeningStock', () => {
    it('should reject RETAIL products in favour of opening stock entries', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...mockProduct,
        productType: ProductType.RETAIL,
      });

      await expect(
        service.registerOpeningStock(
          { productId: 'prod-uuid-1', quantity: 10, reason: 'Opening' },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if stock movements already exist', async () => {
      prisma.product.findUnique.mockResolvedValue(mockProduct);
      prisma.inventoryMovement.count.mockResolvedValue(1);

      await expect(
        service.registerOpeningStock(
          {
            productId: 'prod-uuid-1',
            quantity: 50,
            reason: 'Opening stock',
          },
          mockUser,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should initialize opening stock when 0 movements exist', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...mockProduct,
        currentStock: 0,
      });
      prisma.inventoryMovement.findFirst.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ nextval: '1' }]);
      prisma.inventoryMovement.create.mockResolvedValue({
        id: 'mov-uuid-1',
        movementNumber: 'MOV-00001',
        productId: 'prod-uuid-1',
        movementType: InventoryMovementType.OPENING_STOCK,
        quantity: 50,
        quantityDelta: 50,
        balanceBefore: 0,
        balanceAfter: 50,
        sourceType: 'OPENING_STOCK',
        reason: 'Initial setup',
        operatorId: mockUser.id,
        createdAt: new Date(),
        product: { id: mockProduct.id, sku: mockProduct.sku, name: mockProduct.name },
        operator: { id: mockUser.id, username: mockUser.username, fullName: mockUser.fullName },
      });
      prisma.product.update.mockResolvedValue({
        ...mockProduct,
        currentStock: 50,
      });

      const result = await service.registerOpeningStock(
        {
          productId: 'prod-uuid-1',
          quantity: 50,
          reason: 'Initial setup',
        },
        mockUser,
      );

      expect(result.movementNumber).toBe('MOV-00001');
      expect(result.balanceAfter).toBe(50);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'INVENTORY_OPENING_STOCK',
          status: 'SUCCESS',
        }),
      );
    });
  });

  describe('createStockAdjustment', () => {
    it('should reject DECREASE if quantity exceeds current stock (negative inventory protection)', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...mockProduct,
        currentStock: 5,
      });

      await expect(
        service.createStockAdjustment(
          {
            productId: 'prod-uuid-1',
            type: StockAdjustmentDirection.DECREASE,
            quantity: 10,
            reason: 'Damaged bottles',
          },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should successfully decrease stock when sufficient inventory exists', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...mockProduct,
        currentStock: 20,
      });

      prisma.inventoryMovement.create.mockResolvedValue({
        id: 'mov-uuid-2',
        movementNumber: 'MOV-00002',
        productId: 'prod-uuid-1',
        movementType: InventoryMovementType.ADJUSTMENT_OUT,
        quantity: 3,
        quantityDelta: -3,
        balanceBefore: 20,
        balanceAfter: 17,
        sourceType: 'STOCK_ADJUSTMENT',
        sourceReference: 'ADJ-00001',
        reason: 'Damaged stock removed',
        operatorId: mockUser.id,
        createdAt: new Date(),
        product: { id: mockProduct.id, sku: mockProduct.sku, name: mockProduct.name },
        operator: { id: mockUser.id, username: mockUser.username, fullName: mockUser.fullName },
      });

      prisma.product.update.mockResolvedValue({
        ...mockProduct,
        currentStock: 17,
      });

      prisma.stockAdjustment.create.mockResolvedValue({
        id: 'adj-uuid-1',
        adjustmentNumber: 'ADJ-00001',
        productId: 'prod-uuid-1',
        type: StockAdjustmentType.DECREASE,
        quantity: 3,
        systemStock: 20,
        physicalStock: 17,
        variance: -3,
        reason: 'Damaged stock removed',
        operatorId: mockUser.id,
        createdAt: new Date(),
        product: { id: mockProduct.id, sku: mockProduct.sku, name: mockProduct.name },
        operator: { id: mockUser.id, username: mockUser.username, fullName: mockUser.fullName },
        movement: { movementNumber: 'MOV-00002', balanceAfter: 17 },
      });

      const result = await service.createStockAdjustment(
        {
          productId: 'prod-uuid-1',
          type: StockAdjustmentDirection.DECREASE,
          quantity: 3,
          reason: 'Damaged stock removed',
        },
        mockUser,
      );

      expect(result.adjustmentNumber).toBe('ADJ-00001');
      expect(result.currentStock).toBe(17);
      expect(result.type).toBe(StockAdjustmentType.DECREASE);
    });
  });

  describe('reconcileStockCount', () => {
    it('should create compensating adjustment when counted stock is higher than system stock', async () => {
      prisma.product.findUnique.mockResolvedValue({
        ...mockProduct,
        currentStock: 15,
      });

      prisma.inventoryMovement.create.mockResolvedValue({
        id: 'mov-uuid-3',
        movementNumber: 'MOV-00003',
        productId: 'prod-uuid-1',
        movementType: InventoryMovementType.ADJUSTMENT_IN,
        quantity: 5,
        quantityDelta: 5,
        balanceBefore: 15,
        balanceAfter: 20,
        sourceType: 'COUNT_RECONCILIATION',
        sourceReference: 'ADJ-00002',
        reason: 'Physical count found surplus',
        operatorId: mockUser.id,
        createdAt: new Date(),
        product: { id: mockProduct.id, sku: mockProduct.sku, name: mockProduct.name },
        operator: { id: mockUser.id, username: mockUser.username, fullName: mockUser.fullName },
        movement: { movementNumber: 'MOV-00003', balanceAfter: 20 },
      });

      prisma.product.update.mockResolvedValue({
        ...mockProduct,
        currentStock: 20,
      });

      prisma.stockAdjustment.create.mockResolvedValue({
        id: 'adj-uuid-2',
        adjustmentNumber: 'ADJ-00002',
        productId: 'prod-uuid-1',
        type: StockAdjustmentType.COUNT_RECONCILIATION,
        quantity: 5,
        systemStock: 15,
        physicalStock: 20,
        variance: 5,
        reason: 'Physical count found surplus',
        operatorId: mockUser.id,
        createdAt: new Date(),
        product: { id: mockProduct.id, sku: mockProduct.sku, name: mockProduct.name },
        operator: { id: mockUser.id, username: mockUser.username, fullName: mockUser.fullName },
        movement: { movementNumber: 'MOV-00003', balanceAfter: 20 },
      });

      const result = await service.reconcileStockCount(
        {
          productId: 'prod-uuid-1',
          physicalCount: 20,
          reason: 'Physical count found surplus',
        },
        mockUser,
      );

      expect(result.variance).toBe(5);
      expect(result.currentStock).toBe(20);
      expect(result.type).toBe(StockAdjustmentType.COUNT_RECONCILIATION);
    });
  });

  describe('getDashboardSummary', () => {
    it('should return aggregate metrics with explicit TBD-011 valuation disclaimer', async () => {
      prisma.product.findMany.mockResolvedValue([
        {
          ...mockProduct,
          currentStock: 100,
          minStockLevel: 10,
          category: { id: 'c1', name: 'Cat 1' },
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          ...mockProduct,
          id: 'prod-2',
          currentStock: 50,
          minStockLevel: 10,
          category: { id: 'c1', name: 'Cat 1' },
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);
      prisma.inventoryMovement.findMany.mockResolvedValue([]);

      const result = await service.getDashboardSummary();
      expect(result.totalSkus).toBe(2);
      expect(result.totalUnitsInStock).toBe(150);
      expect(result.disclaimer).toContain('TBD-011');
    });
  });
});
