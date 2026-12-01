import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, BadRequestException, NotFoundException } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { normalizePhoneNumber } from './utils/phone-normalizer';

describe('CustomersService (Unit Tests)', () => {
  let service: CustomersService;
  let prisma: any;
  let auditService: any;

  beforeEach(async () => {
    prisma = {
      customer: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        groupBy: jest.fn(),
      },
      customerHistory: {
        findMany: jest.fn(),
      },
      $queryRaw: jest.fn(),
      $transaction: jest.fn((cb: any) => cb(prisma)),
    };

    auditService = {
      logEvent: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  describe('Phone Normalization Utility', () => {
    it('normalizes standard 10-digit Sri Lankan mobile (0771234567) to +94771234567', () => {
      const res = normalizePhoneNumber('0771234567');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+94771234567');
    });

    it('normalizes 11-digit Sri Lankan number without plus (94771234567) to +94771234567', () => {
      const res = normalizePhoneNumber('94771234567');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+94771234567');
    });

    it('normalizes number with erroneous leading zero after country code (+940771234567)', () => {
      const res = normalizePhoneNumber('+940771234567');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+94771234567');
    });

    it('normalizes phone number with visual formatting spaces, hyphens, and parentheses', () => {
      const res = normalizePhoneNumber('+94 (77) 123-4567');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+94771234567');
    });

    it('preserves valid international E.164 numbers (e.g. UK +447911123456)', () => {
      const res = normalizePhoneNumber('+447911123456');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+447911123456');
    });

    it('rejects invalid or too short numbers', () => {
      const res = normalizePhoneNumber('12345');
      expect(res.isValid).toBe(false);
      expect(res.errorMessage).toBeDefined();
    });
  });

  describe('Customer Creation & Duplicate Policy', () => {
    it('successfully creates customer and generates customer code', async () => {
      prisma.customer.findFirst.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ nextval: 1n }]);
      prisma.customer.findUnique.mockResolvedValue(null);

      const mockCreated = {
        id: 'cust-uuid-1',
        customerCode: 'CUST-00001',
        fullName: 'Sunil Wickramasinghe',
        mobileNumber: '0771234567',
        normalizedMobileNumber: '+94771234567',
        email: 'sunil@example.com',
        gender: 'MALE',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prisma.customer.create.mockResolvedValue(mockCreated);

      const result = await service.create(
        {
          fullName: 'Sunil Wickramasinghe',
          mobileNumber: '0771234567',
          email: 'sunil@example.com',
          gender: 'MALE',
        },
        'admin-uuid',
      );

      expect(result.customerCode).toBe('CUST-00001');
      expect(result.normalizedMobileNumber).toBe('+94771234567');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CUSTOMER_CREATED',
          status: 'SUCCESS',
          actorId: 'admin-uuid',
        }),
      );
    });

    it('rejects registration when customer with same normalized mobile number exists', async () => {
      prisma.customer.findFirst.mockResolvedValue({
        id: 'existing-id',
        customerCode: 'CUST-00001',
        fullName: 'Sunil Wickramasinghe',
        normalizedMobileNumber: '+94771234567',
      });

      await expect(
        service.create({
          fullName: 'Anoma Wickramasinghe',
          mobileNumber: '077-1234567', // equivalent format
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects duplicate mobile number with specific conflict message', async () => {
      prisma.customer.findFirst.mockResolvedValue({
        id: 'existing-id',
        customerCode: 'CUST-00001',
        fullName: 'Sunil Wickramasinghe',
        normalizedMobileNumber: '+94771234567',
      });

      await expect(
        service.create({
          fullName: 'Different Name',
          mobileNumber: '0771234567',
        }),
      ).rejects.toThrow('This mobile number is already registered.');
    });

    it('rejects invalid mobile numbers with BadRequestException', async () => {
      await expect(
        service.create({
          fullName: 'Kasun Bandara',
          mobileNumber: 'abc1234',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Customer Lookup & Shared Phone Flagging', () => {
    it('returns matching customers and identifies shared phone families', async () => {
      const mockList = [
        {
          id: 'cust-1',
          customerCode: 'CUST-00001',
          fullName: 'Sunil Wickramasinghe',
          mobileNumber: '0771234567',
          normalizedMobileNumber: '+94771234567',
          isActive: true,
        },
        {
          id: 'cust-2',
          customerCode: 'CUST-00002',
          fullName: 'Anoma Wickramasinghe',
          mobileNumber: '0771234567',
          normalizedMobileNumber: '+94771234567',
          isActive: true,
        },
      ];
      prisma.customer.findMany.mockResolvedValue(mockList);
      prisma.customer.groupBy.mockResolvedValue([
        { normalizedMobileNumber: '+94771234567', _count: { id: 2 } },
      ]);

      const lookupResults = await service.lookup({ phone: '0771234567' });

      expect(lookupResults).toHaveLength(2);
      expect(lookupResults[0].hasSharedPhone).toBe(true);
      expect(lookupResults[1].hasSharedPhone).toBe(true);
    });
  });

  describe('Customer Profile Updates & History Auditing', () => {
    it('updates customer fields and records field-level diff in history', async () => {
      const existing = {
        id: 'cust-1',
        customerCode: 'CUST-00001',
        fullName: 'Sunil Wickramasinghe',
        mobileNumber: '0771234567',
        normalizedMobileNumber: '+94771234567',
        email: null,
        address: null,
        gender: 'MALE',
        birthDate: null,
        notes: null,
        isActive: true,
      };
      prisma.customer.findUnique.mockResolvedValue(existing);
      prisma.customer.findFirst.mockResolvedValue(null);

      const updated = {
        ...existing,
        email: 'sunil.w@newmail.com',
        notes: 'VIP regular client',
      };
      prisma.customer.update.mockResolvedValue(updated);

      const result = await service.update(
        'cust-1',
        {
          email: 'sunil.w@newmail.com',
          notes: 'VIP regular client',
          reason: 'Customer updated contact details',
        },
        'manager-uuid',
      );

      expect(result.email).toBe('sunil.w@newmail.com');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CUSTOMER_UPDATED',
          status: 'SUCCESS',
          actorId: 'manager-uuid',
        }),
      );
    });

    it('toggles customer active status and records status change history', async () => {
      const existing = {
        id: 'cust-1',
        customerCode: 'CUST-00001',
        fullName: 'Sunil Wickramasinghe',
        isActive: true,
      };
      prisma.customer.findUnique.mockResolvedValue(existing);
      prisma.customer.update.mockResolvedValue({ ...existing, isActive: false });

      const result = await service.toggleStatus('cust-1', false, 'Customer relocated', 'admin-uuid');

      expect(result.isActive).toBe(false);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CUSTOMER_STATUS_CHANGED',
          status: 'SUCCESS',
          actorId: 'admin-uuid',
        }),
      );
    });
  });
});

