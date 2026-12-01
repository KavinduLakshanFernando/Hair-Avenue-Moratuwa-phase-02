import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma, CashDrawerMovementType, CashDrawerSessionStatus } from '@prisma/client';
import { CashDrawerService } from './cash-drawer.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('CashDrawerService', () => {
  let service: CashDrawerService;
  let prisma: any;
  let auditService: any;

  const mockUserCashier = {
    id: 'user-cashier-1',
    fullName: 'Kasun Perera',
    username: 'kasun.p',
  };

  const mockUserManager = {
    id: 'user-manager-1',
    fullName: 'Nimal Jayawardena',
    username: 'nimal.j',
  };

  const mockDrawer = {
    id: 'drawer-1',
    code: 'MAIN',
    name: 'Main Salon Cash Drawer',
    description: 'Shared cash drawer',
    isActive: true,
  };

  const mockOpenSession = {
    id: 'session-1',
    sessionNumber: 'CDS-00001',
    drawerId: 'drawer-1',
    drawer: mockDrawer,
    status: CashDrawerSessionStatus.OPEN,
    openingCash: new Prisma.Decimal('10000.00'),
    openedAt: new Date('2026-11-06T08:00:00Z'),
    openedById: 'user-cashier-1',
    openedBy: mockUserCashier,
    closedAt: null,
    closedById: null,
    closedBy: null,
    expectedClosingCash: null,
    actualCountedCash: null,
    cashVariance: null,
    closingNotes: null,
    isManagerOverride: false,
    overrideManagerId: null,
    overrideManager: null,
    overrideReason: null,
    createdAt: new Date('2026-11-06T08:00:00Z'),
    updatedAt: new Date('2026-11-06T08:00:00Z'),
    movements: [],
  };

  beforeEach(async () => {
    prisma = {
      cashDrawer: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      cashDrawerSession: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      cashDrawerMovement: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      cashDrawerCountEvent: {
        create: jest.fn().mockResolvedValue({ id: 'count-1' }),
      },
      $executeRawUnsafe: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn().mockResolvedValue([{ nextval: 1n }]),
      $transaction: jest.fn((callback) => callback(prisma)),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CashDrawerService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              if (key === 'cashDrawer') {
                return {
                  defaultOpeningAmount: 50000,
                  currency: 'LKR',
                  timezone: 'Asia/Colombo',
                  denominations: [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1],
                };
              }
              return undefined;
            },
          },
        },
      ],
    }).compile();

    service = module.get<CashDrawerService>(CashDrawerService);
  });

  describe('getCurrentSession', () => {
    it('should return hasActiveSession: false when no session is open', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(null);

      const res = await service.getCurrentSession();
      expect(res.hasActiveSession).toBe(false);
      expect(res.session).toBeNull();
    });

    it('should return active session with real-time balance breakdown when OPEN session exists', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue({
        ...mockOpenSession,
        movements: [
          { type: CashDrawerMovementType.CASH_IN, amount: new Prisma.Decimal('5000.00'), signedAmount: new Prisma.Decimal('5000.00') },
          { type: CashDrawerMovementType.CASH_OUT, amount: new Prisma.Decimal('1000.00'), signedAmount: new Prisma.Decimal('-1000.00') },
        ],
      });

      const res = await service.getCurrentSession();
      expect(res.hasActiveSession).toBe(true);
      expect(res.session?.sessionNumber).toBe('CDS-00001');
      expect(res.session?.balance?.openingCash).toBe(10000);
      expect(res.session?.balance?.totalCashIn).toBe(5000);
      expect(res.session?.balance?.totalCashOut).toBe(1000);
      expect(res.session?.balance?.expectedCash).toBe(14000);
    });
  });

  describe('openDrawer', () => {
    it('should reject negative opening cash with BadRequestException', async () => {
      await expect(
        service.openDrawer('user-cashier-1', { openingCash: -500 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject opening if an active session is already open (single active session invariant)', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);

      await expect(
        service.openDrawer('user-cashier-1', { openingCash: 50000 }),
      ).rejects.toThrow(ConflictException);
    });

    it('should successfully open session with zero opening cash', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(null);
      prisma.cashDrawer.findUnique.mockResolvedValue(mockDrawer);
      prisma.$queryRaw.mockResolvedValue([{ nextval: 1n }]);
      prisma.cashDrawerSession.create.mockResolvedValue({
        ...mockOpenSession,
        openingCash: new Prisma.Decimal('0.00'),
      });

      const res = await service.openDrawer('user-cashier-1', {
        openingCash: 0,
        openingVarianceReason: 'No float in safe this morning',
      });
      expect(res.sessionNumber).toBe('CDS-00001');
      expect(res.openingCash).toBe(0);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CASH_DRAWER_OPENED', status: 'SUCCESS' }),
      );
    });

    it('should successfully open session with positive manual float', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(null);
      prisma.cashDrawer.findUnique.mockResolvedValue(mockDrawer);
      prisma.$queryRaw.mockResolvedValue([{ nextval: 2n }]);
      prisma.cashDrawerSession.create.mockResolvedValue({
        ...mockOpenSession,
        sessionNumber: 'CDS-00002',
        openingCash: new Prisma.Decimal('50000.00'),
      });

      const res = await service.openDrawer('user-cashier-1', {
        openingCash: 50000,
        notes: 'Morning float',
      });
      expect(res.sessionNumber).toBe('CDS-00002');
      expect(res.openingCash).toBe(50000);
    });
  });

  describe('recordMovement', () => {
    it('should reject movement with amount <= 0', async () => {
      await expect(
        service.recordMovement('user-cashier-1', {
          type: CashDrawerMovementType.CASH_IN,
          amount: 0,
          reason: 'Petty cash',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject movement if no active session is open', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(null);

      await expect(
        service.recordMovement('user-cashier-1', {
          type: CashDrawerMovementType.CASH_IN,
          amount: 500,
          reason: 'Petty cash',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should return existing record on duplicate idempotencyKey', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);
      const existingMovement = {
        id: 'mov-existing',
        movementNumber: 'CDM-00001',
        sessionId: 'session-1',
        type: CashDrawerMovementType.CASH_IN,
        amount: new Prisma.Decimal('2000.00'),
        signedAmount: new Prisma.Decimal('2000.00'),
        operator: mockUserCashier,
        reason: 'Duplicate check',
        reference: null,
        sourceType: 'MANUAL',
        sourceReference: null,
        createdAt: new Date(),
      };
      prisma.cashDrawerMovement.findUnique.mockResolvedValue(existingMovement);

      const res = await service.recordMovement('user-cashier-1', {
        type: CashDrawerMovementType.CASH_IN,
        amount: 2000,
        reason: 'Duplicate check',
        idempotencyKey: 'idemp-12345',
      });

      expect(res.movementNumber).toBe('CDM-00001');
      expect(prisma.cashDrawerMovement.create).not.toHaveBeenCalled();
    });

    it('should enforce overdraw protection: reject CASH_OUT exceeding available cash', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue({
        ...mockOpenSession,
        openingCash: new Prisma.Decimal('5000.00'),
      });
      // Available cash is 5000.00. Attempt to withdraw 7000.00
      prisma.cashDrawerMovement.findMany.mockResolvedValue([]);

      await expect(
        service.recordMovement('user-cashier-1', {
          type: CashDrawerMovementType.CASH_OUT,
          amount: 7000,
          reason: 'Emergency cash payout',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should successfully record CASH_IN and log audit event', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);
      prisma.cashDrawerMovement.findMany.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([{ nextval: 1n }]);
      const createdMov = {
        id: 'mov-1',
        movementNumber: 'CDM-00001',
        sessionId: 'session-1',
        type: CashDrawerMovementType.CASH_IN,
        amount: new Prisma.Decimal('3000.00'),
        signedAmount: new Prisma.Decimal('3000.00'),
        operator: mockUserCashier,
        reason: 'Added change float',
        reference: 'REF-001',
        sourceType: 'MANUAL',
        sourceReference: null,
        createdAt: new Date(),
      };
      prisma.cashDrawerMovement.create.mockResolvedValue(createdMov);

      const res = await service.recordMovement('user-cashier-1', {
        type: CashDrawerMovementType.CASH_IN,
        amount: 3000,
        reason: 'Added change float',
        reference: 'REF-001',
      });

      expect(res.movementNumber).toBe('CDM-00001');
      expect(res.amount).toBe(3000);
      expect(res.signedAmount).toBe(3000);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CASH_DRAWER_CASH_IN' }),
      );
    });

    it('should successfully record CASH_DROP transferring cash to safe', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);
      prisma.cashDrawerMovement.findMany.mockResolvedValue([
        { signedAmount: new Prisma.Decimal('10000.00') },
      ]);
      // Available = 10000 (opening) + 10000 = 20000
      prisma.$queryRaw.mockResolvedValue([{ nextval: 2n }]);
      const dropMov = {
        id: 'mov-2',
        movementNumber: 'CDM-00002',
        sessionId: 'session-1',
        type: CashDrawerMovementType.CASH_DROP,
        amount: new Prisma.Decimal('15000.00'),
        signedAmount: new Prisma.Decimal('-15000.00'),
        operator: mockUserCashier,
        reason: 'Mid-day cash drop to main safe',
        reference: 'SAFE-DROP-01',
        sourceType: 'MANUAL',
        sourceReference: null,
        createdAt: new Date(),
      };
      prisma.cashDrawerMovement.create.mockResolvedValue(dropMov);

      const res = await service.recordMovement('user-cashier-1', {
        type: CashDrawerMovementType.CASH_DROP,
        amount: 15000,
        reason: 'Mid-day cash drop to main safe',
        reference: 'SAFE-DROP-01',
      });

      expect(res.movementNumber).toBe('CDM-00002');
      expect(res.amount).toBe(15000);
      expect(res.signedAmount).toBe(-15000);
    });
  });

  describe('closeDrawer & Reconciliation', () => {
    it('should reject negative actual counted cash', async () => {
      await expect(
        service.closeDrawer('user-cashier-1', { actualCountedCash: -100 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow ordinary close by a different cashier on the shared drawer', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);
      prisma.cashDrawerMovement.findMany.mockResolvedValue([]);
      prisma.cashDrawerSession.update.mockResolvedValue({
        ...mockOpenSession,
        status: CashDrawerSessionStatus.CLOSED,
        closedAt: new Date(),
        closedById: 'user-other',
        closedBy: { id: 'user-other', fullName: 'Other Cashier', username: 'other' },
        closingCash: new Prisma.Decimal('10000'),
        cashVariance: new Prisma.Decimal('0'),
      });

      const res = await service.closeDrawer('user-other', { actualCountedCash: 10000 });
      expect(res.status).toBe(CashDrawerSessionStatus.CLOSED);
      expect(res.closedBy?.id).toBe('user-other');
    });

    it('should close session and accurately calculate BALANCED variance', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);
      prisma.cashDrawerMovement.findMany.mockResolvedValue([
        {
          id: 'mov-1',
          movementNumber: 'CDM-00001',
          sessionId: 'session-1',
          type: CashDrawerMovementType.CASH_IN,
          amount: new Prisma.Decimal('5000.00'),
          signedAmount: new Prisma.Decimal('5000.00'),
          operator: mockUserCashier,
          reason: 'Initial add',
          createdAt: new Date(),
        },
        {
          id: 'mov-2',
          movementNumber: 'CDM-00002',
          sessionId: 'session-1',
          type: CashDrawerMovementType.CASH_DROP,
          amount: new Prisma.Decimal('3000.00'),
          signedAmount: new Prisma.Decimal('-3000.00'),
          operator: mockUserCashier,
          reason: 'Safe drop',
          createdAt: new Date(),
        },
      ]);
      // Opening 10000 + 5000 - 3000 = 12000 expected. Counted = 12000 -> BALANCED
      prisma.cashDrawerSession.update.mockResolvedValue({
        ...mockOpenSession,
        status: CashDrawerSessionStatus.CLOSED,
        closedAt: new Date(),
        closedBy: mockUserCashier,
        closedById: 'user-cashier-1',
        expectedClosingCash: new Prisma.Decimal('12000.00'),
        actualCountedCash: new Prisma.Decimal('12000.00'),
        cashVariance: new Prisma.Decimal('0.00'),
        isManagerOverride: false,
      });

      const res = await service.closeDrawer('user-cashier-1', { actualCountedCash: 12000 });
      expect(res.status).toBe(CashDrawerSessionStatus.CLOSED);
      expect(res.expectedCash).toBe(12000);
      expect(res.actualCountedCash).toBe(12000);
      expect(res.cashVariance).toBe(0);
      expect(res.varianceStatus).toBe('BALANCED');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CASH_DRAWER_CLOSED' }),
      );
    });

    it('should close session and calculate SHORTAGE variance when cash is missing', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);
      prisma.cashDrawerMovement.findMany.mockResolvedValue([]);
      // Opening 10000. Counted = 9800 -> SHORTAGE -200
      prisma.cashDrawerSession.update.mockResolvedValue({
        ...mockOpenSession,
        status: CashDrawerSessionStatus.CLOSED,
        closedAt: new Date(),
        closedBy: mockUserCashier,
        closedById: 'user-cashier-1',
        expectedClosingCash: new Prisma.Decimal('10000.00'),
        actualCountedCash: new Prisma.Decimal('9800.00'),
        cashVariance: new Prisma.Decimal('-200.00'),
        isManagerOverride: false,
      });

      const res = await service.closeDrawer('user-cashier-1', {
        actualCountedCash: 9800,
        varianceExplanation: 'LKR 200 missing from expected float',
      });
      expect(res.cashVariance).toBe(-200);
      expect(res.varianceStatus).toBe('SHORTAGE');
    });

    it('should close session and calculate OVERAGE variance when excess cash is counted', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);
      prisma.cashDrawerMovement.findMany.mockResolvedValue([]);
      // Opening 10000. Counted = 10350 -> OVERAGE +350
      prisma.cashDrawerSession.update.mockResolvedValue({
        ...mockOpenSession,
        status: CashDrawerSessionStatus.CLOSED,
        closedAt: new Date(),
        closedBy: mockUserCashier,
        closedById: 'user-cashier-1',
        expectedClosingCash: new Prisma.Decimal('10000.00'),
        actualCountedCash: new Prisma.Decimal('10350.00'),
        cashVariance: new Prisma.Decimal('350.00'),
        isManagerOverride: false,
      });

      const res = await service.closeDrawer('user-cashier-1', {
        actualCountedCash: 10350,
        varianceExplanation: 'Extra coins found in drawer',
      });
      expect(res.cashVariance).toBe(350);
      expect(res.varianceStatus).toBe('OVERAGE');
    });
  });

  describe('managerCloseDrawer (Emergency Override)', () => {
    it('should reject manager override if reason is under 5 characters', async () => {
      await expect(
        service.managerCloseDrawer('user-manager-1', {
          actualCountedCash: 10000,
          overrideReason: 'bad',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow manager override close of another cashier session with justification', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(mockOpenSession);
      prisma.cashDrawerMovement.findMany.mockResolvedValue([]);
      prisma.cashDrawerSession.update.mockResolvedValue({
        ...mockOpenSession,
        status: CashDrawerSessionStatus.CLOSED,
        closedAt: new Date(),
        closedById: 'user-manager-1',
        closedBy: mockUserManager,
        isManagerOverride: true,
        overrideManagerId: 'user-manager-1',
        overrideManager: mockUserManager,
        overrideReason: 'Cashier Kasun taken ill suddenly, manager emergency close',
        expectedClosingCash: new Prisma.Decimal('10000.00'),
        actualCountedCash: new Prisma.Decimal('10000.00'),
        cashVariance: new Prisma.Decimal('0.00'),
      });

      const res = await service.managerCloseDrawer('user-manager-1', {
        actualCountedCash: 10000,
        overrideReason: 'Cashier Kasun taken ill suddenly, manager emergency close',
      });

      expect(res.isManagerOverride).toBe(true);
      expect(res.overrideReason).toBe('Cashier Kasun taken ill suddenly, manager emergency close');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CASH_DRAWER_MANAGER_OVERRIDE_CLOSED' }),
      );
    });
  });

  describe('getBalance', () => {
    it('should throw NotFoundException if no active session is open', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue(null);
      await expect(service.getBalance()).rejects.toThrow(NotFoundException);
    });

    it('should calculate balance: opening + cash in - cash out - cash drops', async () => {
      prisma.cashDrawerSession.findFirst.mockResolvedValue({
        ...mockOpenSession,
        openingCash: new Prisma.Decimal('10000.00'),
        movements: [
          { type: CashDrawerMovementType.CASH_IN, amount: new Prisma.Decimal('7000.00'), signedAmount: new Prisma.Decimal('7000.00') },
          { type: CashDrawerMovementType.CASH_OUT, amount: new Prisma.Decimal('1500.00'), signedAmount: new Prisma.Decimal('-1500.00') },
          { type: CashDrawerMovementType.CASH_DROP, amount: new Prisma.Decimal('5000.00'), signedAmount: new Prisma.Decimal('-5000.00') },
        ],
      });

      const res = await service.getBalance();
      expect(res.openingCash).toBe(10000);
      expect(res.totalCashIn).toBe(7000);
      expect(res.totalCashOut).toBe(1500);
      expect(res.totalCashDrop).toBe(5000);
      expect(res.expectedCash).toBe(10500);
      expect(res.movementCount).toBe(3);
    });
  });
});
