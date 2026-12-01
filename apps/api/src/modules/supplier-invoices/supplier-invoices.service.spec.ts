import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, SupplierInvoiceStatus, SupplierStatus } from '@prisma/client';
import { SupplierInvoicesService } from './supplier-invoices.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

describe('SupplierInvoicesService', () => {
  let service: SupplierInvoicesService;
  let prisma: any;
  let auditService: any;

  const mockUser: CurrentUserDto = {
    id: 'user-uuid-1',
    username: 'admin',
    fullName: 'System Administrator',
    email: 'admin@hairavenue.lk',
    isActive: true,
    roles: ['ADMIN'],
    permissions: ['supplier_invoices.create', 'supplier_invoices.read', 'supplier_invoices.cancel'],
  };

  beforeEach(async () => {
    prisma = {
      supplier: {
        findUnique: jest.fn(),
      },
      supplierInvoice: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupplierInvoicesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<SupplierInvoicesService>(SupplierInvoicesService);
  });

  describe('create', () => {
    it('should create supplier invoice with sequence code SINV-00001', async () => {
      prisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        supplierCode: 'SUP-00001',
        name: 'L’Oréal Lanka',
        status: SupplierStatus.ACTIVE,
        creditPeriodDays: 30,
      });

      prisma.supplierInvoice.findUnique.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ nextval: '1' }]);
      prisma.supplierInvoice.create.mockResolvedValue({
        id: 'inv-1',
        supplierId: 'sup-1',
        invoiceNumber: 'BILL-9821',
        referenceCode: 'SINV-00001',
        invoiceDate: new Date('2026-11-20'),
        dueDate: new Date('2026-12-20'),
        totalAmount: new Prisma.Decimal(50000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(50000),
        status: SupplierInvoiceStatus.UNPAID,
        notes: 'November batch',
        supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oréal Lanka' },
        allocations: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.create(
        {
          supplierId: 'sup-1',
          invoiceNumber: 'BILL-9821',
          invoiceDate: '2026-11-20',
          totalAmount: 50000,
          notes: 'November batch',
        },
        mockUser,
      );

      expect(res.referenceCode).toBe('SINV-00001');
      expect(res.invoiceNumber).toBe('BILL-9821');
      expect(res.totalAmount).toBe(50000);
      expect(res.outstandingAmount).toBe(50000);
      expect(res.status).toBe(SupplierInvoiceStatus.UNPAID);
    });

    it('should throw ConflictException on duplicate invoiceNumber for the same supplier', async () => {
      prisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        name: 'L’Oréal Lanka',
        status: SupplierStatus.ACTIVE,
        creditPeriodDays: 30,
      });

      prisma.supplierInvoice.findUnique.mockResolvedValue({ id: 'existing-inv' });

      await expect(
        service.create(
          {
            supplierId: 'sup-1',
            invoiceNumber: 'BILL-9821',
            invoiceDate: '2026-11-20',
            totalAmount: 50000,
          },
          mockUser,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject invoice recording for inactive supplier', async () => {
      prisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        name: 'Inactive Vendor',
        status: SupplierStatus.INACTIVE,
        creditPeriodDays: 30,
      });

      await expect(
        service.create(
          {
            supplierId: 'sup-1',
            invoiceNumber: 'BILL-1',
            invoiceDate: '2026-11-20',
            totalAmount: 10000,
          },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('cancel', () => {
    it('should allow cancellation of an unpaid invoice with zero allocations', async () => {
      prisma.supplierInvoice.findUnique.mockResolvedValue({
        id: 'inv-1',
        referenceCode: 'SINV-00001',
        status: SupplierInvoiceStatus.UNPAID,
        allocations: [],
        supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oréal Lanka' },
      });

      prisma.supplierInvoice.update.mockResolvedValue({
        id: 'inv-1',
        supplierId: 'sup-1',
        invoiceNumber: 'BILL-9821',
        referenceCode: 'SINV-00001',
        invoiceDate: new Date('2026-11-20'),
        dueDate: new Date('2026-12-20'),
        totalAmount: new Prisma.Decimal(50000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(0),
        status: SupplierInvoiceStatus.CANCELLED,
        cancellationReason: 'Entered by mistake',
        cancelledAt: new Date(),
        supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oréal Lanka' },
        allocations: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.cancel('inv-1', { cancellationReason: 'Entered by mistake' }, mockUser);
      expect(res.status).toBe(SupplierInvoiceStatus.CANCELLED);
      expect(res.outstandingAmount).toBe(0);
    });

    it('should reject cancellation if payment allocations exist', async () => {
      prisma.supplierInvoice.findUnique.mockResolvedValue({
        id: 'inv-1',
        referenceCode: 'SINV-00001',
        status: SupplierInvoiceStatus.PARTIALLY_PAID,
        allocations: [{ id: 'alloc-1' }],
        supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oréal Lanka' },
      });

      await expect(
        service.cancel('inv-1', { cancellationReason: 'Wrong vendor' }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getAgingReport', () => {
    it('should classify invoices into correct aging buckets', async () => {
      const today = new Date();
      const past15Days = new Date(today);
      past15Days.setDate(past15Days.getDate() - 15);

      const past45Days = new Date(today);
      past45Days.setDate(past45Days.getDate() - 45);

      const past75Days = new Date(today);
      past75Days.setDate(past75Days.getDate() - 75);

      const futureDate = new Date(today);
      futureDate.setDate(futureDate.getDate() + 10);

      prisma.supplierInvoice.findMany.mockResolvedValue([
        {
          id: 'inv-cur',
          supplierId: 'sup-1',
          dueDate: futureDate,
          outstandingAmount: new Prisma.Decimal(10000),
          supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oreal', creditPeriodDays: 30 },
        },
        {
          id: 'inv-30',
          supplierId: 'sup-1',
          dueDate: past15Days,
          outstandingAmount: new Prisma.Decimal(20000),
          supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oreal', creditPeriodDays: 30 },
        },
        {
          id: 'inv-60',
          supplierId: 'sup-1',
          dueDate: past45Days,
          outstandingAmount: new Prisma.Decimal(30000),
          supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oreal', creditPeriodDays: 30 },
        },
        {
          id: 'inv-90',
          supplierId: 'sup-1',
          dueDate: past75Days,
          outstandingAmount: new Prisma.Decimal(40000),
          supplier: { id: 'sup-1', supplierCode: 'SUP-00001', name: 'L’Oreal', creditPeriodDays: 30 },
        },
      ]);

      const report = await service.getAgingReport();

      expect(report.grandTotal.currentAmount).toBe(10000);
      expect(report.grandTotal.days1To30Amount).toBe(20000);
      expect(report.grandTotal.days31To60Amount).toBe(30000);
      expect(report.grandTotal.days60PlusAmount).toBe(40000);
      expect(report.grandTotal.totalOverdueAmount).toBe(90000);
      expect(report.grandTotal.totalOutstandingAmount).toBe(100000);
    });
  });
});
