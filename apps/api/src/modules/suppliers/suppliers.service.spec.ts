import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, SupplierStatus } from '@prisma/client';
import { SuppliersService } from './suppliers.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

describe('SuppliersService', () => {
  let service: SuppliersService;
  let prisma: any;
  let auditService: any;

  const mockUser: CurrentUserDto = {
    id: 'user-uuid-1',
    username: 'admin',
    fullName: 'System Administrator',
    email: 'admin@hairavenue.lk',
    isActive: true,
    roles: ['ADMIN'],
    permissions: ['suppliers.create', 'suppliers.read', 'suppliers.update', 'suppliers.delete'],
  };

  beforeEach(async () => {
    prisma = {
      supplier: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      supplierInvoice: {
        findMany: jest.fn(),
      },
      supplierPayment: {
        findMany: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SuppliersService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<SuppliersService>(SuppliersService);
  });

  describe('create', () => {
    it('should generate monotonic code SUP-00001 and create supplier', async () => {
      prisma.supplier.findFirst.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ nextval: '1' }]);
      prisma.supplier.create.mockResolvedValue({
        id: 'sup-1',
        supplierCode: 'SUP-00001',
        name: 'L’Oréal Lanka',
        contactPerson: 'Saman',
        phone: '0771234567',
        email: 'orders@loreal.lk',
        address: 'Colombo',
        taxNumber: 'VAT-123',
        creditPeriodDays: 30,
        creditLimit: new Prisma.Decimal(500000),
        bankName: 'Commercial Bank',
        bankBranch: 'Kollupitiya',
        accountNumber: '1000123456',
        accountName: 'L’Oreal Lanka',
        status: SupplierStatus.ACTIVE,
        notes: null,
        invoices: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.create(
        {
          name: 'L’Oréal Lanka',
          phone: '0771234567',
          creditPeriodDays: 30,
        },
        mockUser,
      );

      expect(res.supplierCode).toBe('SUP-00001');
      expect(res.name).toBe('L’Oréal Lanka');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SUPPLIER_CREATE',
          status: 'SUCCESS',
        }),
      );
    });

    it('should throw ConflictException on duplicate supplier name', async () => {
      prisma.supplier.findFirst.mockResolvedValue({ id: 'existing-id', name: 'L’Oréal Lanka' });

      await expect(
        service.create({ name: 'L’Oréal Lanka', phone: '0771234567' }, mockUser),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException on non-numerical phone number', async () => {
      await expect(
        service.create({ name: 'Valid Name', phone: 'invalid-non-num' }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException on duplicate supplier phone number', async () => {
      prisma.supplier.findFirst.mockResolvedValueOnce(null);
      prisma.supplier.findMany.mockResolvedValueOnce([
        { id: 'existing-id', phone: '0771234567' },
      ]);

      await expect(
        service.create({ name: 'New Supplier', phone: '0771234567' }, mockUser),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('delete', () => {
    it('should prevent deleting supplier with linked financial records', async () => {
      prisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        name: 'L’Oréal Lanka',
        supplierCode: 'SUP-00001',
        _count: { invoices: 2, payments: 1 },
      });

      await expect(service.delete('sup-1', mockUser)).rejects.toThrow(BadRequestException);
    });

    it('should safely delete supplier with zero financial history', async () => {
      prisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        name: 'New Supplier',
        supplierCode: 'SUP-00002',
        _count: { invoices: 0, payments: 0 },
      });
      prisma.supplier.delete.mockResolvedValue({});

      const res = await service.delete('sup-1', mockUser);
      expect(res.success).toBe(true);
      expect(prisma.supplier.delete).toHaveBeenCalledWith({ where: { id: 'sup-1' } });
    });
  });

  describe('getStatement', () => {
    it('should compute chronological running balance of invoices and payments', async () => {
      prisma.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        supplierCode: 'SUP-00001',
        name: 'L’Oréal Lanka',
        phone: '0771234567',
        status: SupplierStatus.ACTIVE,
        creditPeriodDays: 30,
        creditLimit: null,
        invoices: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.supplierInvoice.findMany.mockResolvedValue([
        {
          id: 'inv-1',
          referenceCode: 'SINV-00001',
          invoiceNumber: 'BILL-100',
          invoiceDate: new Date('2026-11-01'),
          totalAmount: new Prisma.Decimal(50000),
          notes: 'First delivery',
        },
        {
          id: 'inv-2',
          referenceCode: 'SINV-00002',
          invoiceNumber: 'BILL-101',
          invoiceDate: new Date('2026-11-15'),
          totalAmount: new Prisma.Decimal(30000),
          notes: 'Second delivery',
        },
      ]);

      prisma.supplierPayment.findMany.mockResolvedValue([
        {
          id: 'pay-1',
          paymentCode: 'SPAY-00001',
          paymentDate: new Date('2026-11-10'),
          paymentMethod: 'BANK_TRANSFER',
          amount: new Prisma.Decimal(20000),
          referenceNumber: 'TXN-001',
          chequeNumber: null,
        },
      ]);

      const statement = await service.getStatement('sup-1');

      expect(statement.totalInvoiced).toBe(80000);
      expect(statement.totalPaid).toBe(20000);
      expect(statement.currentOutstanding).toBe(60000);
      expect(statement.items.length).toBe(3);

      // Chronological order:
      // 1. 2026-11-01 Invoice +50000 -> balance 50000
      expect(statement.items[0].referenceCode).toBe('SINV-00001');
      expect(statement.items[0].runningBalance).toBe(50000);

      // 2. 2026-11-10 Payment -20000 -> balance 30000
      expect(statement.items[1].referenceCode).toBe('SPAY-00001');
      expect(statement.items[1].runningBalance).toBe(30000);

      // 3. 2026-11-15 Invoice +30000 -> balance 60000
      expect(statement.items[2].referenceCode).toBe('SINV-00002');
      expect(statement.items[2].runningBalance).toBe(60000);
    });
  });
});
