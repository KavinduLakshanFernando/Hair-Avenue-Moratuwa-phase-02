import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import {
  CashDrawerMovementType,
  CashDrawerSessionStatus,
  Prisma,
  SupplierInvoiceStatus,
  SupplierPaymentMethod,
  SupplierPaymentStatus,
  SupplierStatus,
} from '@prisma/client';
import { SupplierPaymentsService } from './supplier-payments.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

describe('SupplierPaymentsService', () => {
  let service: SupplierPaymentsService;
  let prisma: any;
  let auditService: any;
  let txClient: any;

  const mockUser: CurrentUserDto = {
    id: 'user-uuid-1',
    username: 'admin',
    fullName: 'System Administrator',
    email: 'admin@hairavenue.lk',
    isActive: true,
    roles: ['ADMIN'],
    permissions: ['supplier_payments.create', 'supplier_payments.read', 'supplier_payments.manage_cheque'],
  };

  beforeEach(async () => {
    txClient = {
      $executeRawUnsafe: jest.fn().mockResolvedValue(undefined),
      $queryRaw: jest.fn(),
      supplier: {
        findUnique: jest.fn(),
      },
      supplierInvoice: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      supplierPayment: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      supplierPaymentAllocation: {
        create: jest.fn(),
      },
      cashDrawerSession: {
        findFirst: jest.fn(),
      },
      cashDrawerMovement: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      bankAccount: {
        findUnique: jest.fn(),
      },
    };

    prisma = {
      $transaction: jest.fn((cb) => cb(txClient)),
      supplierPayment: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupplierPaymentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<SupplierPaymentsService>(SupplierPaymentsService);
  });

  describe('create - Cash Payment', () => {
    it('should disburse cash payment, post CASH_OUT to cash drawer, and allocate across invoices', async () => {
      txClient.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        supplierCode: 'SUP-00001',
        name: 'L’Oréal Lanka',
        status: SupplierStatus.ACTIVE,
      });

      txClient.$queryRaw
        .mockResolvedValueOnce([{ nextval: '1' }]) // supplier_payment_code_seq
        .mockResolvedValueOnce([{ nextval: BigInt(5) }]); // cash_drawer_movement_number_seq

      // Active cash drawer with 100,000 cash
      txClient.cashDrawerSession.findFirst.mockResolvedValue({
        id: 'sess-1',
        status: CashDrawerSessionStatus.OPEN,
        openingCash: new Prisma.Decimal(100000),
      });
      txClient.cashDrawerMovement.findMany.mockResolvedValue([]);
      txClient.cashDrawerMovement.create.mockResolvedValue({
        id: 'cdm-1',
        movementNumber: 'CDM-00005',
      });

      txClient.supplierPayment.create.mockResolvedValue({
        id: 'pay-1',
        paymentCode: 'SPAY-00001',
      });

      // Invoice with 50,000 outstanding
      txClient.supplierInvoice.findUnique.mockResolvedValue({
        id: 'inv-1',
        referenceCode: 'SINV-00001',
        supplierId: 'sup-1',
        totalAmount: new Prisma.Decimal(50000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(50000),
        status: SupplierInvoiceStatus.UNPAID,
      });

      txClient.supplierPayment.findUnique.mockResolvedValue({
        id: 'pay-1',
        supplierId: 'sup-1',
        paymentCode: 'SPAY-00001',
        paymentDate: new Date('2026-11-25'),
        paymentMethod: SupplierPaymentMethod.CASH,
        amount: new Prisma.Decimal(30000),
        status: SupplierPaymentStatus.CONFIRMED,
        cashDrawerSessionId: 'sess-1',
        cashDrawerMovement: { movementNumber: 'CDM-00005' },
        allocations: [
          {
            id: 'alloc-1',
            invoiceId: 'inv-1',
            allocatedAmount: new Prisma.Decimal(30000),
            invoice: { referenceCode: 'SINV-00001', invoiceNumber: 'BILL-1' },
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.create(
        {
          supplierId: 'sup-1',
          paymentDate: '2026-11-25T10:00:00.000Z',
          paymentMethod: SupplierPaymentMethod.CASH,
          amount: 30000,
          allocations: [{ invoiceId: 'inv-1', allocatedAmount: 30000 }],
        },
        mockUser,
      );

      expect(res.paymentCode).toBe('SPAY-00001');
      expect(res.amount).toBe(30000);
      expect(res.cashDrawerMovementNumber).toBe('CDM-00005');

      // Check drawer movement creation
      expect(txClient.cashDrawerMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: CashDrawerMovementType.CASH_OUT,
            sourceType: 'SUPPLIER_PAYMENT',
          }),
        }),
      );

      // Check invoice update
      expect(txClient.supplierInvoice.update).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        data: {
          paidAmount: new Prisma.Decimal(30000),
          outstandingAmount: new Prisma.Decimal(20000),
          status: SupplierInvoiceStatus.PARTIALLY_PAID,
        },
      });
    });

    it('should reject cash payment when no cash drawer session is open', async () => {
      txClient.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        status: SupplierStatus.ACTIVE,
      });
      txClient.$queryRaw.mockResolvedValue([{ nextval: '1' }]);
      txClient.cashDrawerSession.findFirst.mockResolvedValue(null);

      await expect(
        service.create(
          {
            supplierId: 'sup-1',
            paymentDate: '2026-11-25T10:00:00.000Z',
            paymentMethod: SupplierPaymentMethod.CASH,
            amount: 5000,
            allocations: [{ invoiceId: 'inv-1', allocatedAmount: 5000 }],
          },
          mockUser,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject payment if allocations sum does not match total amount', async () => {
      await expect(
        service.create(
          {
            supplierId: 'sup-1',
            paymentDate: '2026-11-25T10:00:00.000Z',
            paymentMethod: SupplierPaymentMethod.CASH,
            amount: 50000,
            allocations: [{ invoiceId: 'inv-1', allocatedAmount: 30000 }], // only 30000 allocated!
          },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should prevent over-allocation to an invoice', async () => {
      txClient.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        status: SupplierStatus.ACTIVE,
      });
      txClient.$queryRaw
        .mockResolvedValueOnce([{ nextval: '1' }])
        .mockResolvedValueOnce([{ nextval: BigInt(2) }]);
      txClient.cashDrawerSession.findFirst.mockResolvedValue({
        id: 'sess-1',
        status: CashDrawerSessionStatus.OPEN,
        openingCash: new Prisma.Decimal(100000),
      });
      txClient.cashDrawerMovement.findMany.mockResolvedValue([]);
      txClient.cashDrawerMovement.create.mockResolvedValue({ id: 'cdm-1', movementNumber: 'CDM-00001' });
      txClient.supplierPayment.create.mockResolvedValue({ id: 'pay-1' });

      // Invoice only has 20,000 outstanding, but payment attempts 25,000!
      txClient.supplierInvoice.findUnique.mockResolvedValue({
        id: 'inv-1',
        referenceCode: 'SINV-00001',
        supplierId: 'sup-1',
        totalAmount: new Prisma.Decimal(50000),
        paidAmount: new Prisma.Decimal(30000),
        outstandingAmount: new Prisma.Decimal(20000),
        status: SupplierInvoiceStatus.PARTIALLY_PAID,
      });

      await expect(
        service.create(
          {
            supplierId: 'sup-1',
            paymentDate: '2026-11-25T10:00:00.000Z',
            paymentMethod: SupplierPaymentMethod.CASH,
            amount: 25000,
            allocations: [{ invoiceId: 'inv-1', allocatedAmount: 25000 }],
          },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Cheque Lifecycle (CLEAR / BOUNCE)', () => {
    it('should create cheque payment in PENDING_CLEARANCE status without drawer or bank debit', async () => {
      txClient.supplier.findUnique.mockResolvedValue({
        id: 'sup-1',
        status: SupplierStatus.ACTIVE,
      });
      txClient.$queryRaw.mockResolvedValue([{ nextval: '1' }]);
      txClient.supplierPayment.create.mockResolvedValue({ id: 'pay-1' });

      txClient.supplierInvoice.findUnique.mockResolvedValue({
        id: 'inv-1',
        supplierId: 'sup-1',
        totalAmount: new Prisma.Decimal(40000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(40000),
        status: SupplierInvoiceStatus.UNPAID,
      });

      txClient.supplierPayment.findUnique.mockResolvedValue({
        id: 'pay-1',
        supplierId: 'sup-1',
        paymentCode: 'SPAY-00001',
        paymentDate: new Date('2026-11-25'),
        paymentMethod: SupplierPaymentMethod.CHEQUE,
        amount: new Prisma.Decimal(40000),
        status: SupplierPaymentStatus.PENDING_CLEARANCE,
        chequeNumber: 'CHQ-9821',
        chequeDueDate: new Date('2026-12-10'),
        allocations: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.create(
        {
          supplierId: 'sup-1',
          paymentDate: '2026-11-25T10:00:00.000Z',
          paymentMethod: SupplierPaymentMethod.CHEQUE,
          amount: 40000,
          chequeNumber: 'CHQ-9821',
          chequeDueDate: '2026-12-10',
          allocations: [{ invoiceId: 'inv-1', allocatedAmount: 40000 }],
        },
        mockUser,
      );

      expect(res.status).toBe(SupplierPaymentStatus.PENDING_CLEARANCE);
      expect(res.chequeNumber).toBe('CHQ-9821');
    });

    it('should clear pending cheque and transition status to CONFIRMED', async () => {
      txClient.supplierPayment.findUnique.mockResolvedValue({
        id: 'pay-1',
        paymentCode: 'SPAY-00001',
        paymentMethod: SupplierPaymentMethod.CHEQUE,
        status: SupplierPaymentStatus.PENDING_CLEARANCE,
        chequeNumber: 'CHQ-9821',
        allocations: [],
      });

      txClient.supplierPayment.update.mockResolvedValue({
        id: 'pay-1',
        paymentCode: 'SPAY-00001',
        paymentDate: new Date('2026-11-25'),
        paymentMethod: SupplierPaymentMethod.CHEQUE,
        amount: new Prisma.Decimal(40000),
        status: SupplierPaymentStatus.CONFIRMED,
        chequeNumber: 'CHQ-9821',
        clearedAt: new Date(),
        allocations: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.manageCheque('pay-1', { action: 'CLEAR' }, mockUser);
      expect(res.status).toBe(SupplierPaymentStatus.CONFIRMED);
    });

    it('should bounce pending cheque and reverse invoice allocations', async () => {
      txClient.supplierPayment.findUnique.mockResolvedValue({
        id: 'pay-1',
        paymentCode: 'SPAY-00001',
        paymentMethod: SupplierPaymentMethod.CHEQUE,
        status: SupplierPaymentStatus.PENDING_CLEARANCE,
        chequeNumber: 'CHQ-9821',
        allocations: [
          {
            id: 'alloc-1',
            invoiceId: 'inv-1',
            allocatedAmount: new Prisma.Decimal(40000),
            invoice: {
              id: 'inv-1',
              totalAmount: new Prisma.Decimal(50000),
              paidAmount: new Prisma.Decimal(40000),
              outstandingAmount: new Prisma.Decimal(10000),
              status: SupplierInvoiceStatus.PARTIALLY_PAID,
            },
          },
        ],
      });

      txClient.supplierPayment.update.mockResolvedValue({
        id: 'pay-1',
        paymentCode: 'SPAY-00001',
        paymentDate: new Date('2026-11-25'),
        paymentMethod: SupplierPaymentMethod.CHEQUE,
        amount: new Prisma.Decimal(40000),
        status: SupplierPaymentStatus.BOUNCED,
        chequeNumber: 'CHQ-9821',
        bounceReason: 'Signature mismatch',
        bouncedAt: new Date(),
        allocations: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.manageCheque(
        'pay-1',
        { action: 'BOUNCE', bounceReason: 'Signature mismatch' },
        mockUser,
      );

      expect(res.status).toBe(SupplierPaymentStatus.BOUNCED);
      expect(res.bounceReason).toBe('Signature mismatch');

      // Verify that invoice allocation was REVERSED!
      expect(txClient.supplierInvoice.update).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        data: {
          paidAmount: new Prisma.Decimal(0),
          outstandingAmount: new Prisma.Decimal(50000),
          status: SupplierInvoiceStatus.UNPAID,
        },
      });
    });
  });
});
