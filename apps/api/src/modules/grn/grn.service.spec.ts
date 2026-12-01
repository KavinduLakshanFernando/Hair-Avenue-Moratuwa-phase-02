import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { GrnStatus, InventoryType, ProductSerializationMode, SupplierStatus } from '@prisma/client';
import { GrnService } from './grn.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { RetailUnitsService } from '@/modules/retail-units/retail-units.service';

describe('GrnService', () => {
  let service: GrnService;

  const mockPrisma: any = {
    supplier: { findUnique: jest.fn() },
    product: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    goodsReceivedNote: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    grnItem: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    inventoryMovement: { create: jest.fn() },
    supplierInvoice: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    $queryRaw: jest.fn(),
    $executeRawUnsafe: jest.fn(),
    $transaction: jest.fn((cb) => cb(mockPrisma)),
  };

  const mockAuditService = { logEvent: jest.fn() };
  const mockRetailUnitsService = { recomputeProductStockCache: jest.fn() };

  const testUser = { id: 'usr-1', username: 'admin', fullName: 'Administrator' } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GrnService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAuditService },
        { provide: RetailUnitsService, useValue: mockRetailUnitsService },
      ],
    }).compile();

    service = module.get(GrnService);
    jest.clearAllMocks();
  });

  describe('createDraft', () => {
    it('throws BadRequestException if items array is empty', async () => {
      await expect(
        service.createDraft({ supplierId: 'sup-1', items: [] }, testUser),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws NotFoundException if supplier is not found', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValue(null);

      await expect(
        service.createDraft(
          {
            supplierId: 'sup-non-existent',
            items: [{ productId: 'p1', quantityReceived: 5, unitCost: 1000 }],
          },
          testUser,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws BadRequestException if supplier is inactive', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        name: 'Inactive Vendor',
        status: SupplierStatus.INACTIVE,
      });

      await expect(
        service.createDraft(
          {
            supplierId: 'sup-1',
            items: [{ productId: 'p1', quantityReceived: 5, unitCost: 1000 }],
          },
          testUser,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws BadRequestException if a product is inactive or not found', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        name: 'Active Supplier',
        status: SupplierStatus.ACTIVE,
      });
      mockPrisma.product.findMany.mockResolvedValue([
        { id: 'p1', sku: 'RET-001', name: 'Product 1', isActive: false },
      ]);

      await expect(
        service.createDraft(
          {
            supplierId: 'sup-1',
            items: [{ productId: 'p1', quantityReceived: 5, unitCost: 1000 }],
          },
          testUser,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('successfully creates draft GRN with multiple products and different inventory allocations', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        supplierCode: 'SUP-00001',
        name: 'L’Oréal Professional',
        status: SupplierStatus.ACTIVE,
      });
      mockPrisma.product.findMany.mockResolvedValue([
        { id: 'p1', sku: 'RET-001', name: 'Shampoo 250ml', isActive: true },
        { id: 'p2', sku: 'DAY-001', name: 'Salon Conditioner 5L', isActive: true },
      ]);
      mockPrisma.$queryRaw.mockResolvedValue([{ nextval: '12' }]);

      mockPrisma.goodsReceivedNote.create.mockResolvedValue({
        id: 'grn-1',
        grnNumber: 'GRN-00012',
        supplierId: 'sup-1',
        receivedDate: new Date('2026-11-26'),
        status: GrnStatus.DRAFT,
        branchId: 'MAIN',
        totalAmount: 35000,
        notes: 'Delivery #4812',
        createdById: testUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oréal Professional' },
        items: [
          {
            id: 'item-1',
            grnId: 'grn-1',
            productId: 'p1',
            inventoryType: InventoryType.RETAIL,
            quantityReceived: 10,
            unitCost: 2000,
            totalCost: 20000,
            batchCode: 'LOT-A',
            product: { id: 'p1', sku: 'RET-001', name: 'Shampoo 250ml', sellingPrice: 3000 },
          },
          {
            id: 'item-2',
            grnId: 'grn-1',
            productId: 'p2',
            inventoryType: InventoryType.DAY_TO_DAY,
            quantityReceived: 3,
            unitCost: 5000,
            totalCost: 15000,
            batchCode: 'LOT-B',
            product: { id: 'p2', sku: 'DAY-001', name: 'Salon Conditioner 5L', sellingPrice: 0 },
          },
        ],
        units: [],
      });

      const result = await service.createDraft(
        {
          supplierId: 'sup-1',
          supplierInvoiceNumber: 'INV-4812',
          items: [
            { productId: 'p1', inventoryType: InventoryType.RETAIL, quantityReceived: 10, unitCost: 2000, batchCode: 'LOT-A' },
            { productId: 'p2', inventoryType: InventoryType.DAY_TO_DAY, quantityReceived: 3, unitCost: 5000, batchCode: 'LOT-B' },
          ],
        },
        testUser,
      );

      expect(result.grnNumber).toBe('GRN-00012');
      expect(result.status).toBe(GrnStatus.DRAFT);
      expect(result.items.length).toBe(2);
      expect(mockAuditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'GRN_DRAFT_CREATED', targetId: 'grn-1' }),
      );
    });
  });

  describe('cancelDraft', () => {
    it('cancels a draft GRN', async () => {
      mockPrisma.goodsReceivedNote.findUnique.mockResolvedValue({
        id: 'grn-1',
        grnNumber: 'GRN-00001',
        status: GrnStatus.DRAFT,
      });
      mockPrisma.goodsReceivedNote.update.mockResolvedValue({
        id: 'grn-1',
        grnNumber: 'GRN-00001',
        status: GrnStatus.CANCELLED,
        receivedDate: new Date(),
        totalAmount: 1000,
        createdById: testUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [],
      });

      const res = await service.cancelDraft('grn-1', { reason: 'Wrong supplier' }, testUser);
      expect(res.status).toBe(GrnStatus.CANCELLED);
      expect(mockAuditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'GRN_DRAFT_CANCELLED' }),
      );
    });

    it('rejects cancellation of an already confirmed GRN', async () => {
      mockPrisma.goodsReceivedNote.findUnique.mockResolvedValue({
        id: 'grn-1',
        status: GrnStatus.CONFIRMED,
      });

      await expect(
        service.cancelDraft('grn-1', { reason: 'Mistake' }, testUser),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('confirm', () => {
    it('returns existing confirmed GRN when matching idempotencyKey is found', async () => {
      mockPrisma.goodsReceivedNote.findFirst.mockResolvedValue({
        id: 'grn-1',
        grnNumber: 'GRN-00001',
        status: GrnStatus.CONFIRMED,
        idempotencyKey: 'idem-key-1',
        receivedDate: new Date(),
        totalAmount: 5000,
        createdById: testUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [],
        units: [],
      });

      const res = await service.confirm('grn-1', { idempotencyKey: 'idem-key-1' }, testUser);
      expect(res.grnNumber).toBe('GRN-00001');
      expect(res.status).toBe(GrnStatus.CONFIRMED);
      expect(mockPrisma.inventoryMovement.create).not.toHaveBeenCalled();
    });

    it('rejects confirming non-draft GRN', async () => {
      mockPrisma.goodsReceivedNote.findFirst.mockResolvedValue(null);
      mockPrisma.goodsReceivedNote.findUnique.mockResolvedValue({
        id: 'grn-1',
        status: GrnStatus.CONFIRMED,
      });

      await expect(
        service.confirm('grn-1', {}, testUser),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
