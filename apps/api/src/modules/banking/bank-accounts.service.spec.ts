import { Test, TestingModule } from '@nestjs/testing';
import { BankAccountsService } from './bank-accounts.service';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../auth/services/audit.service';
import { NotFoundException, ConflictException } from '@nestjs/common';

describe('BankAccountsService', () => {
  let service: BankAccountsService;
  let prisma: any;
  let auditService: any;

  const mockBankAccount = {
    id: 'ba-1',
    accountAlias: 'Commercial Bank - Gents Main',
    bankName: 'Commercial Bank of Ceylon',
    accountHolderName: 'Hair Avenue Pvt Ltd',
    accountNumber: '1000889911',
    branch: 'Colombo 03',
    currency: 'LKR',
    isActive: true,
    notes: 'Primary account',
    createdById: 'admin-id',
    updatedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    sectionAssignments: [
      {
        id: 'sa-1',
        sectionId: 'sec-gents',
        bankAccountId: 'ba-1',
        isDefault: true,
        isActive: true,
        section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
      },
    ],
    settlementTerminals: [{ id: 'ct-1' }],
  };

  beforeEach(async () => {
    prisma = {
      bankAccount: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BankAccountsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<BankAccountsService>(BankAccountsService);
  });

  describe('maskAccountNumber', () => {
    it('should correctly mask account numbers preserving last 4 digits', () => {
      expect(service.maskAccountNumber('1000889911')).toBe('•••• •••• 9911');
      expect(service.maskAccountNumber('1234')).toBe('1234');
      expect(service.maskAccountNumber('')).toBe('••••');
    });
  });

  describe('findAll', () => {
    it('should return paginated bank accounts with masked account numbers', async () => {
      prisma.bankAccount.count.mockResolvedValue(1);
      prisma.bankAccount.findMany.mockResolvedValue([mockBankAccount]);

      const result = await service.findAll({ page: 1, limit: 10 });
      expect(result.total).toBe(1);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].accountNumberMasked).toBe('•••• •••• 9911');
      expect(result.data[0].assignedSections).toHaveLength(1);
      expect(result.data[0].assignedSections[0].code).toBe('GENTS');
    });

    it('should filter by search and isActive', async () => {
      prisma.bankAccount.count.mockResolvedValue(0);
      prisma.bankAccount.findMany.mockResolvedValue([]);

      await service.findAll({ search: 'Sampath', isActive: true });
      expect(prisma.bankAccount.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            OR: expect.any(Array),
          }),
        }),
      );
    });
  });

  describe('findById', () => {
    it('should return account when found', async () => {
      prisma.bankAccount.findUnique.mockResolvedValue(mockBankAccount);

      const result = await service.findById('ba-1');
      expect(result.id).toBe('ba-1');
      expect(result.accountNumberMasked).toBe('•••• •••• 9911');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.bankAccount.findUnique.mockResolvedValue(null);

      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should successfully create bank account and log audit event', async () => {
      prisma.bankAccount.findFirst.mockResolvedValue(null);
      prisma.bankAccount.create.mockResolvedValue(mockBankAccount);

      const result = await service.create(
        {
          accountAlias: 'Commercial Bank - Gents Main',
          bankName: 'Commercial Bank of Ceylon',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '1000889911',
          branch: 'Colombo 03',
        },
        'admin-id',
      );

      expect(result.id).toBe('ba-1');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'BANK_ACCOUNT_CREATED',
          status: 'SUCCESS',
        }),
      );
    });

    it('should reject duplicate account number under same bank', async () => {
      prisma.bankAccount.findFirst.mockResolvedValue(mockBankAccount);

      await expect(
        service.create({
          accountAlias: 'Duplicate Account',
          bankName: 'Commercial Bank of Ceylon',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '1000889911',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('update', () => {
    it('should update bank account details and log audit event', async () => {
      prisma.bankAccount.findUnique.mockResolvedValue(mockBankAccount);
      prisma.bankAccount.findFirst.mockResolvedValue(null);
      prisma.bankAccount.update.mockResolvedValue({
        ...mockBankAccount,
        accountAlias: 'Updated Alias',
      });

      const result = await service.update('ba-1', { accountAlias: 'Updated Alias' }, 'admin-id');
      expect(result.accountAlias).toBe('Updated Alias');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'BANK_ACCOUNT_UPDATED',
        }),
      );
    });
  });

  describe('changeStatus', () => {
    it('should toggle active status and record reason', async () => {
      prisma.bankAccount.findUnique.mockResolvedValue(mockBankAccount);
      prisma.bankAccount.update.mockResolvedValue({
        ...mockBankAccount,
        isActive: false,
      });

      const result = await service.changeStatus(
        'ba-1',
        { isActive: false, reason: 'Annual review' },
        'admin-id',
      );
      expect(result.isActive).toBe(false);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'BANK_ACCOUNT_STATUS_CHANGED',
          details: expect.objectContaining({ reason: 'Annual review' }),
        }),
      );
    });
  });

  describe('delete', () => {
    it('should prevent deletion if account is assigned to sections', async () => {
      prisma.bankAccount.findUnique.mockResolvedValue(mockBankAccount);

      await expect(service.delete('ba-1', 'admin-id')).rejects.toThrow(ConflictException);
    });

    it('should safely delete if account has no active section or terminal references', async () => {
      prisma.bankAccount.findUnique.mockResolvedValue({
        ...mockBankAccount,
        sectionAssignments: [],
        settlementTerminals: [],
      });
      prisma.bankAccount.delete.mockResolvedValue(mockBankAccount);

      const result = await service.delete('ba-1', 'admin-id');
      expect(result.success).toBe(true);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'BANK_ACCOUNT_DELETED',
        }),
      );
    });
  });
});
