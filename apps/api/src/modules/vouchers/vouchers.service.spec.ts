import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { VouchersService } from './vouchers.service';
import { PrismaService } from '../../database/prisma.service';
import { CashDrawerService } from '../cash-drawer/cash-drawer.service';
import { AuditService } from '../auth/services/audit.service';
import {
  formatVoucherCode,
  normalizeVoucherCode,
  computeVoucherExpiry,
  isVoucherRedeemableAt,
  normalizeSerialNumber,
  isValidSerialNumber,
} from './utils/voucher-code.util';

describe('VouchersService & Utility Unit Tests', () => {
  describe('Voucher Code Formatter Utility', () => {
    it('should format numbers under 10000 with 4-digit zero-padding', () => {
      expect(formatVoucherCode(1)).toBe('0001');
      expect(formatVoucherCode(42)).toBe('0042');
      expect(formatVoucherCode(999)).toBe('0999');
      expect(formatVoucherCode(9999)).toBe('9999');
    });

    it('should format numbers 10000 and above without truncating digits', () => {
      expect(formatVoucherCode(10000)).toBe('10000');
      expect(formatVoucherCode(123456)).toBe('123456');
    });

    it('should normalize and validate manual voucher serial numbers from preprinted books', () => {
      expect(normalizeSerialNumber('  ha-1001  ')).toBe('HA-1001');
      expect(normalizeSerialNumber('0042')).toBe('0042');
      expect(isValidSerialNumber('HA-1001')).toBe(true);
      expect(isValidSerialNumber('1002')).toBe(true);
      expect(isValidSerialNumber('VOUCHER_2026')).toBe(true);
      expect(isValidSerialNumber('')).toBe(false);
      expect(isValidSerialNumber('bad code with spaces')).toBe(false);
    });

    it('should normalize user-entered voucher codes with leading #, whitespace, and padding', () => {
      expect(normalizeVoucherCode('#0001')).toBe('0001');
      expect(normalizeVoucherCode('#1')).toBe('0001');
      expect(normalizeVoucherCode('  #42  ')).toBe('0042');
      expect(normalizeVoucherCode('1002')).toBe('1002');
      expect(normalizeVoucherCode('#ha-1001')).toBe('HA-1001');
      expect(normalizeVoucherCode('v-5020')).toBe('V-5020');
      expect(normalizeVoucherCode('')).toBe('');
    });
  });

  describe('Voucher Expiry Calculation in Asia/Colombo (+05:30)', () => {
    const validFrom = new Date('2026-11-20T10:00:00.000Z');

    it('should calculate exact duration expiry', () => {
      const expiresAt = computeVoucherExpiry({ validFrom, validityDays: 30, expiryPolicy: 'EXACT_DURATION' });
      const expected = new Date(validFrom.getTime() + 30 * 24 * 60 * 60 * 1000);
      expect(expiresAt.getTime()).toBe(expected.getTime());
    });

    it('should use sentinel expiry when validityDays is 0 (no expiry)', () => {
      const expiresAt = computeVoucherExpiry({ validFrom, validityDays: 0, expiryPolicy: 'EXACT_DURATION' });
      expect(expiresAt.getUTCFullYear()).toBe(9999);
    });

    it('should calculate end of day expiry aligned with Asia/Colombo midnight', () => {
      const expiresAt = computeVoucherExpiry({ validFrom, validityDays: 1, expiryPolicy: 'END_OF_DAY' });
      // In UTC, Asia/Colombo (+05:30) midnight is 18:30 UTC of previous day
      expect(expiresAt.getUTCMinutes()).toBe(30);
      expect(expiresAt.getTime()).toBeGreaterThan(validFrom.getTime());
    });

    it('should correctly evaluate voucher redeemability at timestamps', () => {
      const start = new Date('2026-11-20T00:00:00.000Z');
      const end = new Date('2026-12-20T00:00:00.000Z');

      // Before start
      const before = isVoucherRedeemableAt(start, end, new Date('2026-11-19T23:59:59.000Z'));
      expect(before.redeemable).toBe(false);

      // During validity
      const during = isVoucherRedeemableAt(start, end, new Date('2026-11-25T12:00:00.000Z'));
      expect(during.redeemable).toBe(true);

      // Exactly at expiry boundary (exclusive)
      const atExpiry = isVoucherRedeemableAt(start, end, end);
      expect(atExpiry.redeemable).toBe(false);

      // Past expiry
      const after = isVoucherRedeemableAt(start, end, new Date('2026-12-21T00:00:00.000Z'));
      expect(after.redeemable).toBe(false);
    });
  });

  describe('VouchersService Business Invariants', () => {
    let service: VouchersService;
    let prisma: any;
    let cashDrawerService: any;

    beforeEach(async () => {
      prisma = {
        voucher: {
          findUnique: jest.fn(),
          findMany: jest.fn(),
          count: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
        },
        voucherPolicy: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'pol-1',
            defaultValidityDays: 90,
            expiryPolicy: 'EXACT_DURATION',
            allowPartialRedemption: false,
            allowInsufficientBillForfeit: true,
            maxVoucherFaceValue: new Prisma.Decimal(100000),
          }),
          create: jest.fn(),
        },
        voucherRedemption: {
          findMany: jest.fn(),
        },
        voucherSale: {
          aggregate: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
        },
        voucherSalePayment: {
          aggregate: jest.fn(),
          findMany: jest.fn(),
          findUnique: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
        },
        voucherAuditEvent: {
          create: jest.fn(),
        },
        $queryRaw: jest.fn(),
        $transaction: jest.fn(async (callback: any) => callback(prisma)),
      };

      cashDrawerService = {
        postDrawerMovement: jest.fn(),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          VouchersService,
          { provide: PrismaService, useValue: prisma },
          { provide: CashDrawerService, useValue: cashDrawerService },
          {
            provide: AuditService,
            useValue: {
              recordEvent: jest.fn(),
              logSecurityEvent: jest.fn(),
            },
          },
        ],
      }).compile();

      service = module.get<VouchersService>(VouchersService);
    });

    it('should reject validation for non-existent voucher code', async () => {
      prisma.voucher.findUnique.mockResolvedValue(null);

      const res = await service.validateVoucher({ voucherCode: '9999' }, 'user-1');
      expect(res.isValid).toBe(false);
      expect(res.message).toContain('not found');
    });

    it('should reject validation for REDEEMED voucher with user-friendly message', async () => {
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-1',
        voucherCode: '0001',
        type: 'PAID',
        status: 'REDEEMED',
        redeemedAt: new Date('2026-11-20T10:00:00.000Z'),
        validFrom: new Date('2026-11-01T00:00:00.000Z'),
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        eligibleSections: [],
      });

      const res = await service.validateVoucher({ voucherCode: '0001' }, 'user-1');
      expect(res.isValid).toBe(false);
      expect(res.message).toBe('This voucher has already been redeemed on 2026-11-20. One-time use only.');
    });

    it('should safely return friendly error for REDEEMED voucher when redeemedAt is null', async () => {
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-1-null-date',
        voucherCode: '0001',
        type: 'FREE',
        status: 'REDEEMED',
        redeemedAt: null,
        validFrom: new Date('2026-11-01T00:00:00.000Z'),
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        eligibleSections: [],
      });

      const res = await service.validateVoucher({ voucherCode: '0001' }, 'user-1');
      expect(res.isValid).toBe(false);
      expect(res.message).toBe('This voucher has already been redeemed. One-time use only.');
    });

    it('should normalize voucher code with leading # (e.g. #0001 or #1) when validating', async () => {
      prisma.voucher.findUnique.mockImplementation(async ({ where }: any) => {
        if (where.voucherCode === '0001') {
          return {
            id: 'v-1',
            voucherCode: '0001',
            type: 'PAID',
            status: 'REDEEMED',
            redeemedAt: new Date('2026-11-20T10:00:00.000Z'),
            validFrom: new Date('2026-11-01T00:00:00.000Z'),
            expiresAt: new Date('2026-12-01T00:00:00.000Z'),
            eligibleSections: [],
          };
        }
        return null;
      });

      // Entered with # and single digit or #0001
      const resWithHash = await service.validateVoucher({ voucherCode: '#0001' }, 'user-1');
      expect(resWithHash.isValid).toBe(false);
      expect(resWithHash.message).toBe('This voucher has already been redeemed on 2026-11-20. One-time use only.');

      const resWithShortHash = await service.validateVoucher({ voucherCode: '#1' }, 'user-1');
      expect(resWithShortHash.isValid).toBe(false);
      expect(resWithShortHash.message).toBe('This voucher has already been redeemed on 2026-11-20. One-time use only.');
    });

    it('should reject validation for CANCELLED voucher with user-friendly message (Bug 15)', async () => {
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-cancelled-1',
        voucherCode: '0006',
        type: 'PAID',
        status: 'CANCELLED',
        cancellationReason: null,
        validFrom: new Date('2026-11-01T00:00:00.000Z'),
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        eligibleSections: [],
      });

      const res = await service.validateVoucher({ voucherCode: '0006' }, 'user-1');
      expect(res.isValid).toBe(false);
      expect(res.message).toBe('This voucher is cancelled. Please contact a manager.');
    });

    it('should include cancellation reason in validation message for CANCELLED voucher if present (Bug 15)', async () => {
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-cancelled-2',
        voucherCode: '0009',
        type: 'FREE',
        status: 'CANCELLED',
        cancellationReason: 'Issued in error',
        validFrom: new Date('2026-11-01T00:00:00.000Z'),
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        eligibleSections: [],
      });

      const res = await service.validateVoucher({ voucherCode: '0009' }, 'user-1');
      expect(res.isValid).toBe(false);
      expect(res.message).toBe('This voucher is cancelled (Reason: Issued in error). Please contact a manager.');
    });

    it('should reject validation for BLOCKED voucher with user-friendly message (Bug 12)', async () => {
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-blocked-1',
        voucherCode: '0005',
        type: 'PAID',
        status: 'BLOCKED',
        blockedReason: null,
        validFrom: new Date('2026-11-01T00:00:00.000Z'),
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        eligibleSections: [],
      });

      const res = await service.validateVoucher({ voucherCode: '0005' }, 'user-1');
      expect(res.isValid).toBe(false);
      expect(res.message).toBe('This voucher is blocked. Please contact a manager.');
    });

    it('should include mandatory block reason in validation message for BLOCKED voucher (Bug 14)', async () => {
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-blocked-reason',
        voucherCode: '0008',
        type: 'PAID',
        status: 'BLOCKED',
        blockedReason: 'Suspected stolen card payment',
        validFrom: new Date('2026-11-01T00:00:00.000Z'),
        expiresAt: new Date('2026-12-01T00:00:00.000Z'),
        eligibleSections: [],
      });

      const res = await service.validateVoucher({ voucherCode: '0008' }, 'user-1');
      expect(res.isValid).toBe(false);
      expect(res.message).toBe(
        'This voucher is blocked (Reason: Suspected stolen card payment). Please contact a manager.',
      );
    });

    it('should enforce mandatory reason when blocking a voucher (Bug 14)', async () => {
      await expect(
        service.blockVoucher('v-1', { reason: '' }, 'user-1'),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.blockVoucher('v-1', { reason: '   ' }, 'user-1'),
      ).rejects.toThrow('A reason is required to block a voucher');

      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-1',
        voucherCode: '0001',
        status: 'ACTIVE',
      });
      prisma.voucher.update.mockResolvedValue({
        id: 'v-1',
        voucherCode: '0001',
        status: 'BLOCKED',
        blockedReason: 'Chargeback dispute',
        expiresAt: new Date(Date.now() + 1000000),
      });

      const result = await service.blockVoucher('v-1', { reason: 'Chargeback dispute' }, 'user-1');
      expect(prisma.voucher.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'v-1' },
          data: expect.objectContaining({
            status: 'BLOCKED',
            blockedReason: 'Chargeback dispute',
          }),
        }),
      );
      expect(result.blockedReason).toBe('Chargeback dispute');
    });

    it('should successfully validate an unblocked ACTIVE voucher when entered manually with leading # (Bug 13)', async () => {
      const now = new Date();
      prisma.voucher.findUnique.mockImplementation(async ({ where }: any) => {
        if (where.voucherCode === '0007') {
          return {
            id: 'v-unblocked-7',
            voucherCode: '0007',
            type: 'PAID',
            status: 'ACTIVE',
            benefitType: 'FIXED_AMOUNT',
            faceValue: new Prisma.Decimal(2500),
            validFrom: new Date(now.getTime() - 10000),
            expiresAt: new Date(now.getTime() + 10000000),
            eligibleSections: [],
          };
        }
        return null;
      });

      // User enters #0007 manually in the POS input box
      const res = await service.validateVoucher({ voucherCode: '#0007', invoiceAmount: 5000 }, 'user-1');
      expect(res.isValid).toBe(true);
      expect(res.voucher?.voucherCode).toBe('0007');
      expect(res.applicableAmount).toBe(2500);
    });

    it('should reject validation for EXPIRED voucher even if status flag is stale', async () => {
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-2',
        voucherCode: '0002',
        type: 'PAID',
        status: 'ACTIVE',
        validFrom: new Date('2026-10-01T00:00:00.000Z'),
        expiresAt: new Date('2026-11-01T00:00:00.000Z'), // Past
        eligibleSections: [],
      });

      const res = await service.validateVoucher({ voucherCode: '0002' }, 'user-1');
      expect(res.isValid).toBe(false);
      expect(res.message).toContain('expired');
    });

    it('should successfully validate ACTIVE voucher and calculate applicable deduction', async () => {
      const now = new Date();
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-3',
        voucherCode: '0003',
        type: 'PAID',
        status: 'ACTIVE',
        benefitType: 'FIXED_AMOUNT',
        faceValue: new Prisma.Decimal(5000),
        validFrom: new Date(now.getTime() - 10000),
        expiresAt: new Date(now.getTime() + 10000000),
        eligibleSections: [],
      });

      const res = await service.validateVoucher(
        { voucherCode: '0003', invoiceAmount: 7500 },
        'user-1',
      );
      expect(res.isValid).toBe(true);
      expect(res.applicableAmount).toBe(5000);
      expect(res.redemptionTreatment).toBe('TENDER');
    });

    it('should apply bill forfeiture when invoice total is less than voucher face value', async () => {
      const now = new Date();
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-4',
        voucherCode: '0004',
        type: 'PAID',
        status: 'ACTIVE',
        benefitType: 'FIXED_AMOUNT',
        faceValue: new Prisma.Decimal(10000),
        validFrom: new Date(now.getTime() - 10000),
        expiresAt: new Date(now.getTime() + 10000000),
        eligibleSections: [],
      });

      const res = await service.validateVoucher(
        { voucherCode: '0004', invoiceAmount: 6000 },
        'user-1',
      );
      expect(res.isValid).toBe(true);
      // In one-time voucher redemption, applicable cannot exceed payable bill
      expect(res.applicableAmount).toBe(6000);
    });

    it('should record an audit event and increment print count upon voucher slip printing', async () => {
      prisma.voucher.findUnique.mockResolvedValue({
        id: 'v-5',
        voucherCode: '0005',
        type: 'PAID',
        status: 'ACTIVE',
        faceValue: new Prisma.Decimal(5000),
        printCount: 0,
        issuedAt: new Date(),
        validFrom: new Date(),
        expiresAt: new Date(Date.now() + 86400000),
        customer: { fullName: 'Customer A', mobileNumber: '+94771234567' },
        issuedBy: { fullName: 'Staff User' },
        eligibleSections: [],
        auditEvents: [],
      });

      const slip = await service.getPrintableVoucher('v-5', 'user-1', true);
      expect(slip.voucherCode).toBe('0005');
      expect(prisma.voucherAuditEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'REPRINTED' }),
        }),
      );
    });

    it('should issue free voucher with manual serial number from physical book', async () => {
      prisma.voucher.findUnique.mockResolvedValue(null);
      prisma.voucher.create.mockImplementation((args: any) => ({
        id: 'v-new',
        voucherCode: args.data.voucherCode,
        type: args.data.type,
        benefitType: args.data.benefitType,
        faceValue: args.data.faceValue,
        status: args.data.status,
        activationMode: args.data.activationMode,
        validFrom: args.data.validFrom,
        expiresAt: args.data.expiresAt,
        issuedById: args.data.issuedById,
        issuedAt: args.data.issuedAt,
        issueReason: args.data.issueReason,
      }));

      const res = await service.issueFreeVoucher(
        {
          serialNumber: 'BK-1001',
          benefitType: 'FIXED_AMOUNT' as any,
          faceValue: 2000,
          issueReason: 'VIP Promotion',
        },
        'user-1',
      );

      expect(res.voucherCode).toBe('BK-1001');
      expect(prisma.voucher.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ voucherCode: 'BK-1001' }),
        }),
      );
    });

    it('should reject manual serial number if already registered', async () => {
      prisma.voucher.findUnique.mockResolvedValue({ id: 'v-exists', voucherCode: 'BK-1001' });

      await expect(
        service.issueFreeVoucher(
          {
            serialNumber: 'BK-1001',
            benefitType: 'FIXED_AMOUNT' as any,
            faceValue: 2000,
            issueReason: 'Duplicate Test',
          },
          'user-1',
        ),
      ).rejects.toThrow('already registered');
    });

    it('should reject free voucher issuance if serial number is missing (Bug 19: no auto-generation)', async () => {
      await expect(
        service.issueFreeVoucher(
          {
            benefitType: 'FIXED_AMOUNT' as any,
            faceValue: 2000,
            issueReason: 'Test',
          },
          'user-1',
        ),
      ).rejects.toThrow('Voucher code / serial number is mandatory. Auto-generation is not permitted.');
    });

    it('should reject paid voucher issuance if serial number is missing (Bug 19: no auto-generation)', async () => {
      prisma.cashDrawerSession = {
        findFirst: jest.fn().mockResolvedValue({ id: 'sess-1', status: 'OPEN' }),
      };

      await expect(
        service.issuePaidVoucher(
          {
            faceValue: 5000,
            payments: [{ method: 'CASH' as any, amount: 5000 }],
          },
          'user-1',
        ),
      ).rejects.toThrow('Voucher code / serial number is mandatory. Auto-generation is not permitted.');
    });

    describe('findAll Voucher Search (Bug 17: Search by code with # or customer name)', () => {
      beforeEach(() => {
        prisma.voucher.findMany.mockResolvedValue([
          {
            id: 'v-1',
            voucherCode: '0001',
            type: 'PAID',
            benefitType: 'FIXED_AMOUNT',
            faceValue: new Prisma.Decimal(5000),
            status: 'ACTIVE',
            activationMode: 'IMMEDIATE',
            validFrom: new Date(),
            expiresAt: new Date(Date.now() + 86400000 * 30),
            recipientName: 'Kasun Perera',
            recipientPhone: '0771234567',
            purchaserCustomer: {
              fullName: 'Amila Silva',
              mobileNumber: '0719876543',
              customerCode: 'CUST-0001',
            },
            recipientCustomer: null,
            eligibleSections: [],
            service: null,
            issuedBy: { username: 'staff1' },
            redeemedBy: null,
          },
        ]);
        prisma.voucher.count.mockResolvedValue(1);
      });

      it('should search with voucher code containing # (e.g. #0001) by including stripped and normalized code', async () => {
        const result = await service.findAll({ search: '#0001' });

        expect(result.items).toHaveLength(1);
        expect(prisma.voucher.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              OR: expect.arrayContaining([
                { voucherCode: { contains: '#0001', mode: 'insensitive' } },
                { voucherCode: { contains: '0001', mode: 'insensitive' } },
              ]),
            }),
          }),
        );
      });

      it('should search with short numeric code with # (e.g. #1) and normalize to padded sequence 0001', async () => {
        const result = await service.findAll({ search: '#1' });

        expect(result.items).toHaveLength(1);
        expect(prisma.voucher.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              OR: expect.arrayContaining([
                { voucherCode: { contains: '#1', mode: 'insensitive' } },
                { voucherCode: { contains: '1', mode: 'insensitive' } },
                { voucherCode: { contains: '0001', mode: 'insensitive' } },
              ]),
            }),
          }),
        );
      });

      it('should search by customer recipientName directly stored on voucher', async () => {
        const result = await service.findAll({ search: 'Kasun' });

        expect(result.items).toHaveLength(1);
        expect(prisma.voucher.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              OR: expect.arrayContaining([
                { recipientName: { contains: 'Kasun', mode: 'insensitive' } },
                { purchaserCustomer: { fullName: { contains: 'Kasun', mode: 'insensitive' } } },
                { recipientCustomer: { fullName: { contains: 'Kasun', mode: 'insensitive' } } },
              ]),
            }),
          }),
        );
      });

      it('should search by customer phone or customer code', async () => {
        await service.findAll({ search: '0771234567' });

        expect(prisma.voucher.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              OR: expect.arrayContaining([
                { recipientPhone: { contains: '0771234567', mode: 'insensitive' } },
                { purchaserCustomer: { mobileNumber: { contains: '0771234567', mode: 'insensitive' } } },
                { recipientCustomer: { mobileNumber: { contains: '0771234567', mode: 'insensitive' } } },
              ]),
            }),
          }),
        );
      });
    });

    describe('getSummaryKpis (Bug 22: Accurate KPI Calculations)', () => {
      it('should accurately calculate voucher summary KPIs and keep redeemed/cancelled distinct from expired', async () => {
        const pastDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        (prisma.voucher.findMany as jest.Mock).mockResolvedValueOnce([
          { type: 'PAID', status: 'ACTIVE', faceValue: new Prisma.Decimal(5000), expiresAt: futureDate },
          { type: 'PAID', status: 'ACTIVE', faceValue: new Prisma.Decimal(3000), expiresAt: futureDate },
          { type: 'FREE', status: 'ACTIVE', faceValue: new Prisma.Decimal(1000), expiresAt: futureDate },
          // Past expiry, but already REDEEMED - should count as redeemed, NOT expired
          { type: 'PAID', status: 'REDEEMED', faceValue: new Prisma.Decimal(2000), expiresAt: pastDate },
          // Past expiry, but already CANCELLED - should count as cancelled, NOT expired
          { type: 'FREE', status: 'CANCELLED', faceValue: new Prisma.Decimal(1500), expiresAt: pastDate },
          // BLOCKED voucher
          { type: 'PAID', status: 'BLOCKED', faceValue: new Prisma.Decimal(4000), expiresAt: futureDate },
          // Truly EXPIRED voucher (was active, now past expiry)
          { type: 'PAID', status: 'ACTIVE', faceValue: new Prisma.Decimal(2500), expiresAt: pastDate },
        ]);

        (prisma.voucherSalePayment.aggregate as jest.Mock).mockResolvedValueOnce({
          _sum: { amount: new Prisma.Decimal(10000) },
        });
        (prisma.voucherSale.aggregate as jest.Mock).mockResolvedValueOnce({
          _sum: { amountReceived: new Prisma.Decimal(8000) },
        });
        (prisma.voucherRedemption.findMany as jest.Mock).mockResolvedValueOnce([
          { complimentaryValue: new Prisma.Decimal(500) },
        ]);

        const kpis = await service.getSummaryKpis();

        expect(kpis.totalIssued).toBe(7);
        expect(kpis.totalPaidVouchers).toBe(5);
        expect(kpis.totalFreeVouchers).toBe(2);
        expect(kpis.totalActive).toBe(3); // 2 paid + 1 free active (the past active is expired)
        expect(kpis.totalRedeemed).toBe(1);
        expect(kpis.totalCancelled).toBe(1);
        expect(kpis.totalBlocked).toBe(1);
        expect(kpis.totalExpired).toBe(1);
        expect(kpis.outstandingPaidVoucherLiability).toBe(8000); // 5000 + 3000 active paid vouchers
        expect(kpis.totalPaidVoucherSalesVolume).toBe(10000);
      });
    });
  });
});
