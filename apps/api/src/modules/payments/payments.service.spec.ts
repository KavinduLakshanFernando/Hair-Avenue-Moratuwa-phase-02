import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CashDrawerService } from '@/modules/cash-drawer/cash-drawer.service';
import { PaymentRoutingService } from '@/modules/payment-routing/payment-routing.service';
import { ManagerApprovalPinService } from './services/manager-approval-pin.service';
import { EvidenceStorageService } from './services/evidence-storage.service';
import { PaymentsService } from './payments.service';
import { SerializedRetailCheckoutService } from '@/modules/invoices/serialized-retail-checkout.service';
import {
  InvoiceStatus,
  InvoicePaymentStatus,
  PaymentMethod,
  PaymentStatus,
  CashDrawerSessionStatus,
  AppointmentStatus,
  Prisma,
} from '@prisma/client';

describe('PaymentsService Unit Tests', () => {
  let service: PaymentsService;
  let prisma: any;
  let auditService: any;
  let cashDrawerService: any;
  let paymentRoutingService: any;
  let managerApprovalPinService: any;
  let evidenceStorageService: any;

  const mockUserId = 'u1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';
  const mockManagerId = 'm9b8c7d6-e5f4-3a2b-1c0d-9e8f7a6b5c4d';
  const mockInvoiceId = 'inv-uuid-001';
  const mockBankAccountId = 'bank-acc-uuid-001';
  const mockSectionGents = { id: 'sec-gents-id', code: 'GENTS', name: 'Gents Section', isActive: true };
  const mockSectionLadies = { id: 'sec-ladies-id', code: 'LADIES', name: 'Ladies Section', isActive: true };
  const mockSectionRetail = { id: 'sec-retail-id', code: 'RETAIL', name: 'Retail Section', isActive: true };

  const mockActiveSession = {
    id: 'session-001',
    sessionNumber: 'CDS-00001',
    status: CashDrawerSessionStatus.OPEN,
    openingCash: new Prisma.Decimal(5000),
    drawer: { id: 'drawer-001', code: 'MAIN', name: 'Main Salon Cash Drawer' },
  };

  const mockCardTerminal = {
    id: 'terminal-001',
    terminalCode: 'CT-GENTS-01',
    terminalName: 'Gents POS Terminal',
    provider: 'Commercial Bank',
    isActive: true,
  };

  const mockBankAccount = {
    id: mockBankAccountId,
    accountAlias: 'Commercial Bank Gents',
    bankName: 'Commercial Bank',
    accountNumber: '100099887766',
    branch: 'Bambalapitiya',
    isActive: true,
  };

  beforeEach(async () => {
    prisma = {
      invoice: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
      },
      payment: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      paymentReceipt: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
      },
      cashDrawerSession: {
        findFirst: jest.fn(),
      },
      cardTerminal: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      section: {
        findUnique: jest.fn(),
      },
      sectionCardTerminalAssignment: {
        findFirst: jest.fn(),
      },
      invoiceProductLine: {
        count: jest.fn().mockResolvedValue(0),
      },
      appointment: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      voucherSalePayment: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(prisma)),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn(),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(true),
    };

    cashDrawerService = {
      recordPosPaymentMovement: jest.fn().mockResolvedValue({
        id: 'cdm-001',
        movementNumber: 'CDM-00001',
        amount: new Prisma.Decimal(2500),
      }),
    };

    paymentRoutingService = {
      resolvePaymentConfiguration: jest.fn().mockResolvedValue({
        cardTerminals: [
          {
            id: mockCardTerminal.id,
            terminalCode: mockCardTerminal.terminalCode,
            terminalName: mockCardTerminal.terminalName,
            provider: mockCardTerminal.provider,
            isDefault: true,
          },
        ],
        bankAccounts: [
          {
            id: mockBankAccount.id,
            accountAlias: mockBankAccount.accountAlias,
            bankName: mockBankAccount.bankName,
            accountNumberMasked: '•••• •••• 7766',
            branch: mockBankAccount.branch,
            isDefault: true,
          },
        ],
      }),
    };

    managerApprovalPinService = {
      verifyPin: jest.fn().mockResolvedValue(true),
      getPinStatus: jest.fn().mockResolvedValue({ isEnrolled: true, isLocked: false }),
    };

    evidenceStorageService = {
      saveEvidence: jest.fn(),
      getEvidence: jest.fn(),
    };

    const serializedRetailCheckout = {
      assertSerializedUnitsReservedForInvoice: jest.fn().mockResolvedValue(undefined),
      finalizeRetailOnInvoicePaid: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
        { provide: CashDrawerService, useValue: cashDrawerService },
        { provide: PaymentRoutingService, useValue: paymentRoutingService },
        { provide: ManagerApprovalPinService, useValue: managerApprovalPinService },
        { provide: EvidenceStorageService, useValue: evidenceStorageService },
        { provide: SerializedRetailCheckoutService, useValue: serializedRetailCheckout },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
    prisma.section.findUnique.mockResolvedValue(mockSectionGents);
  });

  describe('getInvoiceSettlementContext', () => {
    it('should return context for a single-section issued invoice with active drawer and terminals', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.UNPAID,
        currency: 'LKR',
        totalAmount: new Prisma.Decimal(5000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(5000),
        customer: { id: 'cust-1', fullName: 'Kavindu Perera', mobileNumber: '+94771234567', customerCode: 'CUST-00001' },
        lines: [
          { id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents },
        ],
        payments: [],
      });
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);

      const result = await service.getInvoiceSettlementContext(mockInvoiceId);

      expect(result.invoiceNumber).toBe('INV-00001');
      expect(result.totalAmount).toBe(5000);
      expect(result.outstandingAmount).toBe(5000);
      expect(result.isMixedSection).toBe(false);
      expect(result.section?.code).toBe('GENTS');
      expect(result.activeCashDrawerSession.hasActiveSession).toBe(true);
      expect(result.eligibleCardTerminals.length).toBe(1);
      expect(result.canCollectCash).toBe(true);
      expect(result.canCollectCard).toBe(true);
      expect(result.settlementBlockedReason).toBeNull();
    });

    it('should allow settlement for Gents+Ladies combined invoice using billing section routing', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00002',
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.UNPAID,
        currency: 'LKR',
        totalAmount: new Prisma.Decimal(8000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(8000),
        billingSectionId: mockSectionGents.id,
        lines: [
          { id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents },
          { id: 'line-2', sectionId: mockSectionLadies.id, section: mockSectionLadies },
        ],
        payments: [],
      });
      prisma.section.findUnique.mockResolvedValue(mockSectionGents);
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);
      prisma.sectionCardTerminalAssignment.findFirst.mockResolvedValue({
        id: 'assign-1',
        sectionId: mockSectionGents.id,
        cardTerminalId: mockCardTerminal.id,
        isActive: true,
        cardTerminal: mockCardTerminal,
      });

      const result = await service.getInvoiceSettlementContext(mockInvoiceId);

      expect(result.isMixedSection).toBe(true);
      expect(result.canCollectCash).toBe(true);
      expect(result.canCollectCard).toBe(true);
      expect(result.settlementBlockedReason).toBeNull();
      expect(result.section?.id).toBe(mockSectionGents.id);
    });

    it('should return informative block reason when invoice is DRAFT', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00003',
        status: InvoiceStatus.DRAFT,
        paymentStatus: InvoicePaymentStatus.UNPAID,
        currency: 'LKR',
        totalAmount: new Prisma.Decimal(3000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(3000),
        lines: [{ id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents }],
        payments: [],
      });
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);

      const result = await service.getInvoiceSettlementContext(mockInvoiceId);

      expect(result.canCollectCash).toBe(false);
      expect(result.canCollectCard).toBe(false);
      expect(result.settlementBlockedReason).toContain('DRAFT status');
    });
  });

  describe('collectCashPayment', () => {
    it('should successfully process cash payment, update balances to PARTIALLY_PAID, and create receipt', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.UNPAID,
        currency: 'LKR',
        totalAmount: new Prisma.Decimal(5000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(5000),
        lines: [{ id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents }],
      });

      // Sequences: payment_number_seq = 1, receipt_number_seq = 1
      prisma.$queryRaw
        .mockResolvedValueOnce([{ nextval: 1n }])
        .mockResolvedValueOnce([{ nextval: 1n }]);

      prisma.payment.create.mockResolvedValue({
        id: 'pay-001',
        paymentNumber: 'PAY-00001',
        amount: new Prisma.Decimal(2500),
      });

      prisma.invoice.update.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.PARTIALLY_PAID,
        totalAmount: new Prisma.Decimal(5000),
        paidAmount: new Prisma.Decimal(2500),
        outstandingAmount: new Prisma.Decimal(2500),
        issuedAt: new Date(),
        createdAt: new Date(),
      });

      prisma.paymentReceipt.create.mockResolvedValue({
        id: 'rec-001',
        receiptNumber: 'REC-00001',
      });

      prisma.payment.findUniqueOrThrow.mockResolvedValue({
        id: 'pay-001',
        paymentNumber: 'PAY-00001',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal(2500),
        cashTendered: new Prisma.Decimal(3000),
        changeReturned: new Prisma.Decimal(500),
        currency: 'LKR',
        cashDrawerSessionId: mockActiveSession.id,
        cashDrawerMovementId: 'cdm-001',
        section: mockSectionGents,
        createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
        receipt: {
          id: 'rec-001',
          receiptNumber: 'REC-00001',
          receiptDate: new Date(),
          receiptData: {},
        },
      });

      const result = await service.collectCashPayment(mockUserId, {
        invoiceId: mockInvoiceId,
        amount: 2500,
        cashTendered: 3000,
        notes: 'Partial cash payment',
      });

      expect(result.paymentNumber).toBe('PAY-00001');
      expect(result.amount).toBe(2500);
      expect(result.cashTendered).toBe(3000);
      expect(result.changeReturned).toBe(500);
      expect(cashDrawerService.recordPosPaymentMovement).toHaveBeenCalled();
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'PAYMENT_CASH_COLLECTED' }),
      );
    });

    it('BUG-17: should automatically transition linked appointment to COMPLETED upon full cash settlement', async () => {
      const mockAppointmentId = 'apt-uuid-123';
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        appointmentId: mockAppointmentId,
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.UNPAID,
        currency: 'LKR',
        totalAmount: new Prisma.Decimal(3000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(3000),
        lines: [{ id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents }],
      });

      prisma.$queryRaw
        .mockResolvedValueOnce([{ nextval: 1n }])
        .mockResolvedValueOnce([{ nextval: 1n }]);

      prisma.payment.create.mockResolvedValue({
        id: 'pay-001',
        paymentNumber: 'PAY-00001',
        amount: new Prisma.Decimal(3000),
      });

      prisma.invoice.update.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.PAID,
        totalAmount: new Prisma.Decimal(3000),
        paidAmount: new Prisma.Decimal(3000),
        outstandingAmount: new Prisma.Decimal(0),
        issuedAt: new Date(),
        createdAt: new Date(),
      });

      prisma.paymentReceipt.create.mockResolvedValue({
        id: 'rec-001',
        receiptNumber: 'REC-00001',
      });

      // Mock appointment in database
      prisma.appointment.findUnique.mockResolvedValue({
        id: mockAppointmentId,
        appointmentNumber: 'APT-00055',
        status: AppointmentStatus.IN_SERVICE,
      });
      prisma.appointment.update.mockResolvedValue({
        id: mockAppointmentId,
        status: AppointmentStatus.COMPLETED,
      });

      prisma.payment.findUniqueOrThrow.mockResolvedValue({
        id: 'pay-001',
        paymentNumber: 'PAY-00001',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal(3000),
        cashTendered: new Prisma.Decimal(3000),
        changeReturned: new Prisma.Decimal(0),
        currency: 'LKR',
        cashDrawerSessionId: mockActiveSession.id,
        cashDrawerMovementId: 'cdm-001',
        section: mockSectionGents,
        createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
        receipt: {
          id: 'rec-001',
          receiptNumber: 'REC-00001',
          receiptDate: new Date(),
          receiptData: {},
        },
      });

      const result = await service.collectCashPayment(mockUserId, {
        invoiceId: mockInvoiceId,
        amount: 3000,
        cashTendered: 3000,
      });

      expect(result.paymentNumber).toBe('PAY-00001');
      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockAppointmentId },
          data: expect.objectContaining({
            status: AppointmentStatus.COMPLETED,
          }),
        }),
      );
    });

    it('BUG-17: should NOT transition linked appointment status when payment is partial', async () => {
      const mockAppointmentId = 'apt-uuid-123';
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        appointmentId: mockAppointmentId,
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.UNPAID,
        currency: 'LKR',
        totalAmount: new Prisma.Decimal(5000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(5000),
        lines: [{ id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents }],
      });

      prisma.$queryRaw
        .mockResolvedValueOnce([{ nextval: 1n }])
        .mockResolvedValueOnce([{ nextval: 1n }]);

      prisma.payment.create.mockResolvedValue({
        id: 'pay-001',
        paymentNumber: 'PAY-00001',
        amount: new Prisma.Decimal(2000),
      });

      prisma.invoice.update.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.PARTIALLY_PAID,
        totalAmount: new Prisma.Decimal(5000),
        paidAmount: new Prisma.Decimal(2000),
        outstandingAmount: new Prisma.Decimal(3000),
        issuedAt: new Date(),
        createdAt: new Date(),
      });

      prisma.paymentReceipt.create.mockResolvedValue({
        id: 'rec-001',
        receiptNumber: 'REC-00001',
      });

      prisma.payment.findUniqueOrThrow.mockResolvedValue({
        id: 'pay-001',
        paymentNumber: 'PAY-00001',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal(2000),
        cashTendered: new Prisma.Decimal(2000),
        changeReturned: new Prisma.Decimal(0),
        currency: 'LKR',
        cashDrawerSessionId: mockActiveSession.id,
        cashDrawerMovementId: 'cdm-001',
        section: mockSectionGents,
        createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
        receipt: {
          id: 'rec-001',
          receiptNumber: 'REC-00001',
          receiptDate: new Date(),
          receiptData: {},
        },
      });

      await service.collectCashPayment(mockUserId, {
        invoiceId: mockInvoiceId,
        amount: 2000,
        cashTendered: 2000,
      });

      expect(prisma.appointment.update).not.toHaveBeenCalled();
    });

    it('should reject cash payment when no cash drawer session is open', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(null);

      await expect(
        service.collectCashPayment(mockUserId, {
          invoiceId: mockInvoiceId,
          amount: 2000,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject cash payment when payment amount exceeds outstanding balance', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        totalAmount: new Prisma.Decimal(5000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(5000),
        lines: [{ id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents }],
      });

      await expect(
        service.collectCashPayment(mockUserId, {
          invoiceId: mockInvoiceId,
          amount: 6000, // exceeds 5000
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject cash payment on mixed-section invoices (TBD-004 / D-015)', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        totalAmount: new Prisma.Decimal(7000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(7000),
        lines: [
          { id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents },
          { id: 'line-2', sectionId: 'sec-weddings', section: { id: 'sec-weddings', code: 'WEDDINGS', name: 'Weddings' } },
        ],
      });

      await expect(
        service.collectCashPayment(mockUserId, {
          invoiceId: mockInvoiceId,
          amount: 3000,
        }),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should collect cash when invoice has only retail product lines using billingSectionId routing', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockActiveSession);
      prisma.invoiceProductLine.count.mockResolvedValue(2);
      prisma.section.findUnique.mockResolvedValue(mockSectionGents);
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00028',
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.UNPAID,
        currency: 'LKR',
        totalAmount: new Prisma.Decimal(4500),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(4500),
        billingSectionId: mockSectionGents.id,
        lines: [],
        customer: null,
      });

      prisma.$queryRaw
        .mockResolvedValueOnce([{ nextval: 28n }])
        .mockResolvedValueOnce([{ nextval: 28n }]);

      prisma.payment.create.mockResolvedValue({
        id: 'pay-028',
        paymentNumber: 'PAY-00028',
        amount: new Prisma.Decimal(4500),
      });

      prisma.invoice.update.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00028',
        status: InvoiceStatus.ISSUED,
        paymentStatus: InvoicePaymentStatus.PAID,
        totalAmount: new Prisma.Decimal(4500),
        paidAmount: new Prisma.Decimal(4500),
        outstandingAmount: new Prisma.Decimal(0),
        issuedAt: new Date(),
        createdAt: new Date(),
      });

      prisma.paymentReceipt.create.mockResolvedValue({
        id: 'rec-028',
        receiptNumber: 'REC-00028',
      });

      prisma.payment.findUniqueOrThrow.mockResolvedValue({
        id: 'pay-028',
        paymentNumber: 'PAY-00028',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal(4500),
        cashTendered: new Prisma.Decimal(4500),
        changeReturned: new Prisma.Decimal(0),
        currency: 'LKR',
        cashDrawerSessionId: mockActiveSession.id,
        cashDrawerMovementId: 'cdm-028',
        section: mockSectionGents,
        createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
        receipt: {
          id: 'rec-028',
          receiptNumber: 'REC-00028',
          receiptDate: new Date(),
          receiptData: {},
        },
      });

      const result = await service.collectCashPayment(mockUserId, {
        invoiceId: mockInvoiceId,
        amount: 4500,
        cashTendered: 4500,
      });

      expect(result.paymentNumber).toBe('PAY-00028');
      expect(prisma.section.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: mockSectionGents.id } }),
      );
      expect(prisma.paymentReceipt.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            receiptData: expect.objectContaining({
              section: mockSectionGents,
            }),
          }),
        }),
      );
    });
  });

  describe('initiateCardPayment & confirmCardPayment', () => {
    it('should initiate card payment in PENDING status without touching drawer balance', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        totalAmount: new Prisma.Decimal(5000),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(5000),
        lines: [{ id: 'line-1', sectionId: mockSectionGents.id, section: mockSectionGents }],
      });
      prisma.cardTerminal.findUnique.mockResolvedValue(mockCardTerminal);
      prisma.sectionCardTerminalAssignment.findFirst.mockResolvedValue({
        id: 'assign-1',
        sectionId: mockSectionGents.id,
        cardTerminalId: mockCardTerminal.id,
        isActive: true,
      });

      prisma.$queryRaw.mockResolvedValueOnce([{ nextval: 2n }]);

      prisma.payment.create.mockResolvedValue({
        id: 'pay-card-001',
        paymentNumber: 'PAY-00002',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CARD,
        status: PaymentStatus.PENDING,
        amount: new Prisma.Decimal(5000),
        currency: 'LKR',
        cardTerminal: mockCardTerminal,
        section: mockSectionGents,
        createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.initiateCardPayment(mockUserId, {
        invoiceId: mockInvoiceId,
        amount: 5000,
        cardTerminalId: mockCardTerminal.id,
      });

      expect(result.status).toBe(PaymentStatus.PENDING);
      expect(result.paymentNumber).toBe('PAY-00002');
      expect(cashDrawerService.recordPosPaymentMovement).not.toHaveBeenCalled();
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'PAYMENT_CARD_INITIATED' }),
      );
    });

    it('should initiate card for retail-only invoice using any active terminal', async () => {
      const ladiesTerminal = {
        id: 'terminal-ladies-99',
        terminalCode: 'CT-LADIES-99',
        terminalName: 'Ladies Counter Terminal',
        provider: 'Sampath',
        isActive: true,
      };
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-RETAIL-01',
        status: InvoiceStatus.ISSUED,
        totalAmount: new Prisma.Decimal(3800),
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(3800),
        billingSectionId: mockSectionRetail.id,
        lines: [],
      });
      prisma.invoiceProductLine = { count: jest.fn().mockResolvedValue(1) };
      prisma.section.findUnique.mockResolvedValue(mockSectionRetail);
      prisma.cardTerminal.findUnique.mockResolvedValue(ladiesTerminal);

      prisma.$queryRaw.mockResolvedValueOnce([{ nextval: 12n }]);
      prisma.payment.create.mockResolvedValue({
        id: 'pay-card-retail',
        paymentNumber: 'PAY-00012',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CARD,
        status: PaymentStatus.PENDING,
        amount: new Prisma.Decimal(3800),
        cardTerminal: ladiesTerminal,
        section: mockSectionRetail,
        createdBy: { id: mockUserId, fullName: 'Cashier', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.initiateCardPayment(mockUserId, {
        invoiceId: mockInvoiceId,
        amount: 3800,
        cardTerminalId: ladiesTerminal.id,
      });

      expect(paymentRoutingService.resolvePaymentConfiguration).not.toHaveBeenCalled();
      expect(prisma.sectionCardTerminalAssignment.findFirst).not.toHaveBeenCalled();
      expect(result.status).toBe(PaymentStatus.PENDING);
    });

    it('should confirm card payment with terminal reference and settle invoice to PAID', async () => {
      const pendingPayment = {
        id: 'pay-card-001',
        paymentNumber: 'PAY-00002',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CARD,
        status: PaymentStatus.PENDING,
        amount: new Prisma.Decimal(5000),
        invoice: {
          id: mockInvoiceId,
          invoiceNumber: 'INV-00001',
          status: InvoiceStatus.ISSUED,
          paidAmount: new Prisma.Decimal(0),
          outstandingAmount: new Prisma.Decimal(5000),
          lines: [{ section: mockSectionGents }],
        },
        cardTerminal: mockCardTerminal,
        section: mockSectionGents,
      };

      prisma.payment.findUnique.mockResolvedValue(pendingPayment);
      prisma.invoice.findUniqueOrThrow.mockResolvedValue(pendingPayment.invoice);
      prisma.$queryRaw.mockResolvedValueOnce([{ nextval: 2n }]);

      prisma.invoice.update.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        paidAmount: new Prisma.Decimal(5000),
        outstandingAmount: new Prisma.Decimal(0),
        paymentStatus: InvoicePaymentStatus.PAID,
        issuedAt: new Date(),
        createdAt: new Date(),
      });

      prisma.paymentReceipt.create.mockResolvedValue({
        id: 'rec-card-001',
        receiptNumber: 'REC-00002',
      });

      prisma.payment.findUniqueOrThrow.mockResolvedValue({
        id: pendingPayment.id,
        paymentNumber: pendingPayment.paymentNumber,
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CARD,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal(5000),
        currency: 'LKR',
        terminalTxnRef: 'TXN-984210',
        cardAuthCode: 'AUTH-1234',
        cardLast4: '5678',
        cardTerminal: mockCardTerminal,
        section: mockSectionGents,
        createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
        receipt: {
          id: 'rec-card-001',
          receiptNumber: 'REC-00002',
          receiptDate: new Date(),
          receiptData: {},
        },
      });

      const result = await service.confirmCardPayment('pay-card-001', mockUserId, {
        terminalTxnRef: 'TXN-984210',
        cardAuthCode: 'AUTH-1234',
        cardLast4: '5678',
      });

      expect(result.status).toBe(PaymentStatus.CONFIRMED);
      expect(result.terminalTxnRef).toBe('TXN-984210');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'PAYMENT_CARD_CONFIRMED' }),
      );
    });
  });

  describe('cancelCardPayment', () => {
    it('should cancel a PENDING card payment', async () => {
      prisma.payment.findUnique.mockResolvedValue({
        id: 'pay-pending-001',
        paymentNumber: 'PAY-00003',
        status: PaymentStatus.PENDING,
        invoice: { invoiceNumber: 'INV-00001' },
      });

      prisma.payment.update.mockResolvedValue({
        id: 'pay-pending-001',
        paymentNumber: 'PAY-00003',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.CARD,
        status: PaymentStatus.CANCELLED,
        amount: new Prisma.Decimal(2000),
        currency: 'LKR',
        section: mockSectionGents,
        createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.cancelCardPayment('pay-pending-001', mockUserId, 'Customer chose cash');
      expect(result.status).toBe(PaymentStatus.CANCELLED);
    });

    it('should reject cancelling a non-pending payment', async () => {
      prisma.payment.findUnique.mockResolvedValue({
        id: 'pay-confirmed-001',
        paymentNumber: 'PAY-00001',
        status: PaymentStatus.CONFIRMED,
        invoice: { invoiceNumber: 'INV-00001' },
      });

      await expect(
        service.cancelCardPayment('pay-confirmed-001', mockUserId, 'Try cancel'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('initiateBankTransfer', () => {
    it('should reject payment with zero or negative amount', async () => {
      await expect(
        service.initiateBankTransfer(mockUserId, {
          invoiceId: mockInvoiceId,
          amount: 0,
          bankAccountId: mockBankAccountId,
          transferRef: 'TXN-001',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject payment when invoice is in DRAFT status', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        status: InvoiceStatus.DRAFT,
        lines: [],
      });

      await expect(
        service.initiateBankTransfer(mockUserId, {
          invoiceId: mockInvoiceId,
          amount: 1000,
          bankAccountId: mockBankAccountId,
          transferRef: 'TXN-001',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject payment on mixed section invoice with 422 (TBD-004)', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        status: InvoiceStatus.ISSUED,
        outstandingAmount: new Prisma.Decimal(5000),
        lines: [
          { section: mockSectionGents },
          { section: { id: 'sec-weddings', code: 'WEDDINGS', name: 'Weddings' } },
        ],
      });

      await expect(
        service.initiateBankTransfer(mockUserId, {
          invoiceId: mockInvoiceId,
          amount: 2000,
          bankAccountId: mockBankAccountId,
          transferRef: 'TXN-001',
        }),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should reject if transfer amount exceeds outstanding balance', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        status: InvoiceStatus.ISSUED,
        outstandingAmount: new Prisma.Decimal(3000),
        lines: [{ section: mockSectionGents }],
      });

      await expect(
        service.initiateBankTransfer(mockUserId, {
          invoiceId: mockInvoiceId,
          amount: 5000,
          bankAccountId: mockBankAccountId,
          transferRef: 'TXN-001',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject if duplicate reference already exists in CONFIRMED state', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        status: InvoiceStatus.ISSUED,
        outstandingAmount: new Prisma.Decimal(5000),
        lines: [{ section: mockSectionGents }],
      });

      prisma.payment.findFirst.mockResolvedValueOnce({
        id: 'existing-confirmed-id',
        paymentNumber: 'PAY-00001',
        status: PaymentStatus.CONFIRMED,
      });

      await expect(
        service.initiateBankTransfer(mockUserId, {
          invoiceId: mockInvoiceId,
          amount: 2000,
          bankAccountId: mockBankAccountId,
          transferRef: 'TXN-DUP-001',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should successfully record PENDING bank transfer without reducing invoice balance', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        outstandingAmount: new Prisma.Decimal(5000),
        lines: [{ section: mockSectionGents }],
      });

      prisma.payment.findFirst.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ nextval: 10n }]);

      prisma.payment.create.mockResolvedValue({
        id: 'pay-new-bt-1',
        paymentNumber: 'PAY-00010',
        invoiceId: mockInvoiceId,
        method: PaymentMethod.BANK_TRANSFER,
        status: PaymentStatus.PENDING,
        amount: new Prisma.Decimal(2500),
        currency: 'LKR',
        bankAccountId: mockBankAccountId,
        bankTransferRef: 'TXN-SAFE-001',
        section: mockSectionGents,
        createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await service.initiateBankTransfer(mockUserId, {
        invoiceId: mockInvoiceId,
        amount: 2500,
        bankAccountId: mockBankAccountId,
        transferRef: 'TXN-SAFE-001',
      });

      expect(res.paymentNumber).toBe('PAY-00010');
      expect(res.status).toBe(PaymentStatus.PENDING);
      expect(res.amount).toBe(2500);
      expect(prisma.invoice.update).not.toHaveBeenCalled();
      expect(cashDrawerService.recordPosPaymentMovement).not.toHaveBeenCalled();
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'BANK_TRANSFER_PAYMENT_INITIATED' }),
      );
    });
  });

  describe('approveBankTransfer', () => {
    const mockPendingPayment = {
      id: 'pay-bt-pending-01',
      paymentNumber: 'PAY-00050',
      invoiceId: mockInvoiceId,
      method: PaymentMethod.BANK_TRANSFER,
      status: PaymentStatus.PENDING,
      amount: new Prisma.Decimal(3000),
      bankAccountId: mockBankAccountId,
      bankTransferRef: 'TXN-VERIFIED-01',
      createdById: mockUserId, // Submitter is Cashier
      section: mockSectionGents,
      createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should reject approval when submitter is the reviewer (Maker-Checker violation)', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockPendingPayment);

      await expect(
        service.approveBankTransfer('pay-bt-pending-01', mockUserId, {
          approvalPin: '123456',
          bankVerifiedAccountChecked: true,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject approval if manager attestation checkbox is false', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockPendingPayment);

      await expect(
        service.approveBankTransfer('pay-bt-pending-01', mockManagerId, {
          approvalPin: '123456',
          bankVerifiedAccountChecked: false,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject approval if manager approval PIN verification fails', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockPendingPayment);
      managerApprovalPinService.verifyPin.mockRejectedValue(new UnauthorizedException('Incorrect approval PIN'));

      await expect(
        service.approveBankTransfer('pay-bt-pending-01', mockManagerId, {
          approvalPin: '999999',
          bankVerifiedAccountChecked: true,
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should atomically confirm payment, update invoice settlement, and generate official receipt', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockPendingPayment);
      prisma.payment.findFirst.mockResolvedValue(null); // No duplicate confirmed

      prisma.invoice.findUnique.mockResolvedValue({
        id: mockInvoiceId,
        invoiceNumber: 'INV-00001',
        status: InvoiceStatus.ISSUED,
        totalAmount: new Prisma.Decimal(5000),
        paidAmount: new Prisma.Decimal(2000), // Previously paid 2000
        outstandingAmount: new Prisma.Decimal(3000),
        payments: [{ amount: new Prisma.Decimal(2000) }],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prisma.payment.update.mockResolvedValue({
        ...mockPendingPayment,
        status: PaymentStatus.CONFIRMED,
        bankVerifiedById: mockManagerId,
        bankVerifiedAt: new Date(),
        bankVerifiedAccountChecked: true,
        bankVerifiedBy: { id: mockManagerId, fullName: 'Manager User', username: 'manager1' },
      });

      prisma.$queryRaw.mockResolvedValue([{ nextval: 99n }]);
      prisma.paymentReceipt.create.mockResolvedValue({
        id: 'rec-00099',
        receiptNumber: 'REC-00099',
        paymentId: 'pay-bt-pending-01',
        invoiceId: mockInvoiceId,
        receiptDate: new Date(),
        receiptData: {},
      });

      const res = await service.approveBankTransfer('pay-bt-pending-01', mockManagerId, {
        approvalPin: '123456',
        bankVerifiedAccountChecked: true,
        verificationNotes: 'Verified on bank portal',
      });

      expect(managerApprovalPinService.verifyPin).toHaveBeenCalledWith(mockManagerId, '123456');
      expect(prisma.payment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pay-bt-pending-01' },
          data: expect.objectContaining({ status: PaymentStatus.CONFIRMED }),
        }),
      );
      expect(prisma.invoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockInvoiceId },
          data: expect.objectContaining({
            paymentStatus: InvoicePaymentStatus.PAID,
          }),
        }),
      );
      expect(prisma.paymentReceipt.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ receiptNumber: 'REC-00099' }),
        }),
      );
      expect(cashDrawerService.recordPosPaymentMovement).not.toHaveBeenCalled();
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'BANK_TRANSFER_PAYMENT_APPROVED' }),
      );
      expect(res.status).toBe(PaymentStatus.CONFIRMED);
    });
  });

  describe('rejectBankTransfer', () => {
    const mockPendingPayment = {
      id: 'pay-bt-pending-02',
      paymentNumber: 'PAY-00051',
      invoiceId: mockInvoiceId,
      method: PaymentMethod.BANK_TRANSFER,
      status: PaymentStatus.PENDING,
      amount: new Prisma.Decimal(2000),
      createdById: mockUserId,
      invoice: { invoiceNumber: 'INV-00001' },
      section: mockSectionGents,
      createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should reject rejection when submitter is the reviewer', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockPendingPayment);

      await expect(
        service.rejectBankTransfer('pay-bt-pending-02', mockUserId, {
          approvalPin: '123456',
          rejectionReason: 'Funds not received',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject if rejection reason is missing or too short', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockPendingPayment);

      await expect(
        service.rejectBankTransfer('pay-bt-pending-02', mockManagerId, {
          approvalPin: '123456',
          rejectionReason: 'bad',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should transition payment to REJECTED and preserve invoice balance without creating receipt', async () => {
      prisma.payment.findUnique.mockResolvedValue(mockPendingPayment);
      prisma.payment.update.mockResolvedValue({
        ...mockPendingPayment,
        status: PaymentStatus.REJECTED,
        bankRejectionReason: 'Funds not found in account statement',
      });

      const res = await service.rejectBankTransfer('pay-bt-pending-02', mockManagerId, {
        approvalPin: '123456',
        rejectionReason: 'Funds not found in account statement',
      });

      expect(res.status).toBe(PaymentStatus.REJECTED);
      expect(prisma.invoice.update).not.toHaveBeenCalled();
      expect(prisma.paymentReceipt.create).not.toHaveBeenCalled();
      expect(cashDrawerService.recordPosPaymentMovement).not.toHaveBeenCalled();
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'BANK_TRANSFER_PAYMENT_REJECTED' }),
      );
    });
  });

  describe('Voucher payment settlement tracking', () => {
    it('aggregates card machine balance including voucher card payments when filtering by cardTerminalId', () => {
      prisma.payment.findMany.mockResolvedValueOnce([
        {
          method: PaymentMethod.CARD,
          status: PaymentStatus.CONFIRMED,
          amount: new Prisma.Decimal('1500.00'),
        },
      ]);
      prisma.voucherSalePayment.findMany.mockResolvedValueOnce([
        {
          method: PaymentMethod.CARD,
          status: 'CONFIRMED',
          amount: new Prisma.Decimal('2500.00'), // Voucher card payment on this terminal
        },
      ]);
      prisma.$queryRaw.mockResolvedValue([]);

      return service
        .getPaymentSettlementsSummary({ cardTerminalId: mockCardTerminal.id } as any)
        .then((summary) => {
          expect(summary.cardCollections).toBe('4000.00'); // 1500 + 2500
          expect(summary.totalConfirmedCollections).toBe('4000.00');
          expect(summary.netCollections).toBe('4000.00');
          expect(summary.transactionCount).toBe(2);
        });
    });

    it('aggregates respective accounts when split tender is used for vouchers', () => {
      prisma.payment.findMany.mockResolvedValueOnce([]);
      prisma.voucherSalePayment.findMany.mockResolvedValueOnce([
        {
          method: PaymentMethod.CASH,
          status: 'CONFIRMED',
          amount: new Prisma.Decimal('1000.00'),
        },
        {
          method: PaymentMethod.CARD,
          status: 'CONFIRMED',
          amount: new Prisma.Decimal('1500.00'),
        },
      ]);
      prisma.$queryRaw.mockResolvedValue([]);

      return service.getPaymentSettlementsSummary({} as any).then((summary) => {
        expect(summary.cashCollections).toBe('1000.00');
        expect(summary.cardCollections).toBe('1500.00');
        expect(summary.totalConfirmedCollections).toBe('2500.00');
        expect(summary.transactionCount).toBe(2);
      });
    });

    it('returns combined payments and voucher sales in findPaymentSettlements', async () => {
      prisma.payment.count.mockResolvedValueOnce(1);
      prisma.voucherSalePayment.count.mockResolvedValueOnce(1);
      prisma.$queryRaw.mockResolvedValue([]);

      prisma.payment.findMany.mockResolvedValueOnce([
        {
          id: 'pay-01',
          paymentNumber: 'PAY-00001',
          invoiceId: mockInvoiceId,
          method: PaymentMethod.CARD,
          status: PaymentStatus.CONFIRMED,
          amount: new Prisma.Decimal('1500.00'),
          createdAt: new Date('2026-11-20T10:00:00Z'),
          invoice: { invoiceNumber: 'INV-001', customer: null },
          cardTerminal: mockCardTerminal,
          section: mockSectionGents,
          createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        },
      ]);

      prisma.voucherSalePayment.findMany.mockResolvedValueOnce([
        {
          id: 'vsp-01',
          method: PaymentMethod.CARD,
          status: 'CONFIRMED',
          amount: new Prisma.Decimal('2500.00'),
          terminalTxnRef: 'tx-01',
          createdAt: new Date('2026-11-21T10:00:00Z'),
          cardTerminal: mockCardTerminal,
          voucherSale: {
            id: 'vs-01',
            amountReceived: new Prisma.Decimal('2500.00'),
            voucher: {
              id: 'v-01',
              voucherCode: 'VCH-0001',
              faceValue: new Prisma.Decimal('2500.00'),
              status: 'ACTIVE',
            },
            payments: [],
          },
          createdBy: { id: mockUserId, fullName: 'Cashier Staff', username: 'cashier1' },
        },
      ]);

      const result = await service.findPaymentSettlements({
        cardTerminalId: mockCardTerminal.id,
      } as any);

      expect(result.total).toBe(2);
      expect(result.items.length).toBe(2);
      expect(result.items[0].paymentNumber).toBe('VOUCHER-VCH-0001');
      expect(result.items[0].amount).toBe(2500);
      expect(result.items[0].slipOrBankReference).toBe('tx-01');
      expect(result.items[1].paymentNumber).toBe('PAY-00001');
      expect(result.items[1].amount).toBe(1500);
    });
  });
});
