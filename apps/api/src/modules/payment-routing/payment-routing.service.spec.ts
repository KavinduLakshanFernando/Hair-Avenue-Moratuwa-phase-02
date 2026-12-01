import { Test, TestingModule } from '@nestjs/testing';
import { PaymentRoutingService } from './payment-routing.service';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../auth/services/audit.service';
import {
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PaymentMethodQuery } from './dto';

describe('PaymentRoutingService', () => {
  let service: PaymentRoutingService;
  let prisma: any;
  let auditService: any;

  const mockGentsSection = {
    id: 'sec-gents',
    code: 'GENTS',
    name: 'Gents Section',
    isActive: true,
    bankAccountAssignments: [
      {
        id: 'saa-1',
        sectionId: 'sec-gents',
        bankAccountId: 'ba-1',
        isDefault: true,
        isActive: true,
        bankAccount: {
          id: 'ba-1',
          accountAlias: 'Commercial Bank - Gents Main',
          bankName: 'Commercial Bank of Ceylon',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '1000889911',
          branch: 'Colombo 03',
          currency: 'LKR',
          isActive: true,
        },
      },
    ],
    cardTerminalAssignments: [
      {
        id: 'cta-1',
        sectionId: 'sec-gents',
        cardTerminalId: 'ct-1',
        isDefault: true,
        isActive: true,
        cardTerminal: {
          id: 'ct-1',
          terminalCode: 'TERM-GENTS-01',
          terminalName: 'Gents POS Counter Terminal',
          provider: 'Commercial Bank',
          model: 'Verifone V200t',
          tid: 'TID-001',
          isActive: true,
        },
      },
    ],
  };

  const mockLadiesSection = {
    id: 'sec-ladies',
    code: 'LADIES',
    name: 'Ladies Section',
    isActive: true,
    bankAccountAssignments: [
      {
        id: 'saa-2',
        sectionId: 'sec-ladies',
        bankAccountId: 'ba-2',
        isDefault: true,
        isActive: true,
        bankAccount: {
          id: 'ba-2',
          accountAlias: 'Sampath Bank - Ladies Main',
          bankName: 'Sampath Bank PLC',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '2000776622',
          branch: 'Colombo 07',
          currency: 'LKR',
          isActive: true,
        },
      },
    ],
    cardTerminalAssignments: [
      {
        id: 'cta-2',
        sectionId: 'sec-ladies',
        cardTerminalId: 'ct-2',
        isDefault: true,
        isActive: true,
        cardTerminal: {
          id: 'ct-2',
          terminalCode: 'TERM-LADIES-01',
          terminalName: 'Ladies Reception Terminal',
          provider: 'Sampath Bank',
          model: 'PAX A920',
          tid: 'TID-002',
          isActive: true,
        },
      },
    ],
  };

  const mockRetailSection = {
    id: 'sec-retail',
    code: 'RETAIL',
    name: 'Retail Section',
    isActive: true,
  };

  beforeEach(async () => {
    prisma = {
      section: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      bankAccount: {
        findMany: jest.fn(),
      },
      cardTerminal: {
        findMany: jest.fn(),
      },
      sectionBankAccountAssignment: {
        deleteMany: jest.fn(),
        create: jest.fn(),
      },
      sectionCardTerminalAssignment: {
        deleteMany: jest.fn(),
        create: jest.fn(),
      },
      retailPaymentRoutingSetting: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      retailPaymentRoutingHistory: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn().mockImplementation((cb) => cb(prisma)),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentRoutingService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<PaymentRoutingService>(PaymentRoutingService);
  });

  describe('getAllSectionsRouting', () => {
    it('should return routing overview for salon sections', async () => {
      prisma.section.findMany.mockResolvedValue([mockGentsSection, mockLadiesSection]);

      const result = await service.getAllSectionsRouting();
      expect(result).toHaveLength(2);
      expect(result[0].section.code).toBe('GENTS');
      expect(result[0].defaultBankAccount?.accountAlias).toBe('Commercial Bank - Gents Main');
      expect(result[0].defaultCardTerminal?.terminalCode).toBe('TERM-GENTS-01');
    });
  });

  describe('assignSectionBankAccounts', () => {
    it('should assign bank accounts and designate default', async () => {
      prisma.section.findUnique.mockResolvedValue(mockGentsSection);
      prisma.bankAccount.findMany.mockResolvedValue([{ id: 'ba-1', isActive: true }]);

      const result = await service.assignSectionBankAccounts(
        'sec-gents',
        { bankAccountIds: ['ba-1'], defaultBankAccountId: 'ba-1' },
        'admin-id',
      );

      expect(prisma.sectionBankAccountAssignment.deleteMany).toHaveBeenCalledWith({
        where: { sectionId: 'sec-gents' },
      });
      expect(prisma.sectionBankAccountAssignment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          sectionId: 'sec-gents',
          bankAccountId: 'ba-1',
          isDefault: true,
        }),
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SECTION_PAYMENT_ASSIGNMENT_UPDATED',
        }),
      );
    });

    it('should reject assigning bank accounts directly to RETAIL', async () => {
      prisma.section.findUnique.mockResolvedValue(mockRetailSection);

      await expect(
        service.assignSectionBankAccounts('sec-retail', { bankAccountIds: ['ba-1'] }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject default account if not in selected accounts', async () => {
      prisma.section.findUnique.mockResolvedValue(mockGentsSection);
      prisma.bankAccount.findMany.mockResolvedValue([{ id: 'ba-1', isActive: true }]);

      await expect(
        service.assignSectionBankAccounts('sec-gents', {
          bankAccountIds: ['ba-1'],
          defaultBankAccountId: 'ba-999',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('assignSectionCardTerminals', () => {
    it('should assign card terminals and audit event', async () => {
      prisma.section.findUnique.mockResolvedValue(mockGentsSection);
      prisma.cardTerminal.findMany.mockResolvedValue([{ id: 'ct-1', isActive: true }]);

      await service.assignSectionCardTerminals(
        'sec-gents',
        { cardTerminalIds: ['ct-1'] },
        'admin-id',
      );

      expect(prisma.sectionCardTerminalAssignment.deleteMany).toHaveBeenCalled();
      expect(prisma.sectionCardTerminalAssignment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          sectionId: 'sec-gents',
          cardTerminalId: 'ct-1',
          isDefault: true,
        }),
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SECTION_PAYMENT_ASSIGNMENT_UPDATED',
        }),
      );
    });

    it('should reject assigning card terminals directly to RETAIL', async () => {
      prisma.section.findUnique.mockResolvedValue(mockRetailSection);

      await expect(
        service.assignSectionCardTerminals('sec-retail', { cardTerminalIds: ['ct-1'] }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getRetailRouting', () => {
    it('should return retail routing pointing to parent section', async () => {
      prisma.section.findUnique.mockResolvedValue(mockRetailSection);
      prisma.retailPaymentRoutingSetting.findFirst.mockResolvedValue({
        id: 'setting-1',
        parentSectionId: 'sec-ladies',
        isActive: true,
        updatedAt: new Date(),
        parentSection: mockLadiesSection,
      });

      const result = await service.getRetailRouting();
      expect(result.retailSection.code).toBe('RETAIL');
      expect(result.parentSection?.code).toBe('LADIES');
      expect(result.isConfigured).toBe(true);
      expect(result.resolvedBankAccounts[0].accountAlias).toBe('Sampath Bank - Ladies Main');
      expect(result.resolvedCardTerminals[0].terminalCode).toBe('TERM-LADIES-01');
    });
  });

  describe('updateRetailRouting', () => {
    it('should update retail parent to Gents and record audit history', async () => {
      prisma.section.findUnique.mockImplementation(({ where }: any) => {
        if (where.code === 'RETAIL') return Promise.resolve(mockRetailSection);
        if (where.id === 'sec-gents') return Promise.resolve(mockGentsSection);
        return Promise.resolve(null);
      });

      prisma.retailPaymentRoutingSetting.findFirst.mockResolvedValue({
        id: 'setting-1',
        parentSectionId: 'sec-ladies',
        isActive: true,
      });

      await service.updateRetailRouting(
        { parentSectionId: 'sec-gents', reason: 'Shifted POS desk' },
        'admin-id',
      );

      expect(prisma.retailPaymentRoutingHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          previousParentSectionId: 'sec-ladies',
          newParentSectionId: 'sec-gents',
          reason: 'Shifted POS desk',
          changedById: 'admin-id',
        }),
      });

      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'RETAIL_PAYMENT_ROUTING_CHANGED',
        }),
      );
    });

    it('should reject setting RETAIL as its own parent', async () => {
      prisma.section.findUnique.mockResolvedValue(mockRetailSection);

      await expect(
        service.updateRetailRouting({ parentSectionId: 'sec-retail' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('resolvePaymentConfiguration', () => {
    it('should resolve Gents directly without redirection (isRouted: false)', async () => {
      prisma.section.findUnique.mockImplementation(({ where }: any) => {
        if (where.id === 'sec-gents') return Promise.resolve(mockGentsSection);
        return Promise.resolve(null);
      });

      const result = await service.resolvePaymentConfiguration('sec-gents');
      expect(result.originalSection.code).toBe('GENTS');
      expect(result.effectiveSection.code).toBe('GENTS');
      expect(result.isRouted).toBe(false);
      expect(result.bankAccounts).toHaveLength(1);
      expect(result.cardTerminals).toHaveLength(1);
    });

    it('should resolve Retail through configured parent section (isRouted: true)', async () => {
      prisma.section.findUnique.mockImplementation(({ where }: any) => {
        if (where.id === 'sec-retail') return Promise.resolve(mockRetailSection);
        if (where.id === 'sec-ladies') return Promise.resolve(mockLadiesSection);
        return Promise.resolve(null);
      });

      prisma.retailPaymentRoutingSetting.findFirst.mockResolvedValue({
        parentSection: mockLadiesSection,
        isActive: true,
      });

      const result = await service.resolvePaymentConfiguration('sec-retail');
      expect(result.originalSection.code).toBe('RETAIL');
      expect(result.effectiveSection.code).toBe('LADIES');
      expect(result.isRouted).toBe(true);
      expect(result.bankAccounts[0].accountAlias).toBe('Sampath Bank - Ladies Main');
      expect(result.cardTerminals[0].terminalCode).toBe('TERM-LADIES-01');
    });

    it('should throw UnprocessableEntityException if Retail parent is unconfigured', async () => {
      prisma.section.findUnique.mockResolvedValue(mockRetailSection);
      prisma.retailPaymentRoutingSetting.findFirst.mockResolvedValue(null);

      await expect(service.resolvePaymentConfiguration('sec-retail')).rejects.toThrow(
        UnprocessableEntityException,
      );
    });

    it('should throw UnprocessableEntityException if requested CARD but section has no card terminals', async () => {
      const sectionNoTerminals = {
        ...mockGentsSection,
        cardTerminalAssignments: [],
      };
      prisma.section.findUnique.mockResolvedValue(sectionNoTerminals);

      await expect(
        service.resolvePaymentConfiguration('sec-gents', PaymentMethodQuery.CARD),
      ).rejects.toThrow(UnprocessableEntityException);
    });
  });
});
