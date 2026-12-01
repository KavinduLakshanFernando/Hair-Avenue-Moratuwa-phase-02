import { Test, TestingModule } from '@nestjs/testing';
import { CardTerminalsService } from './card-terminals.service';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../auth/services/audit.service';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';

describe('CardTerminalsService', () => {
  let service: CardTerminalsService;
  let prisma: any;
  let auditService: any;

  const mockCardTerminal = {
    id: 'ct-1',
    terminalCode: 'TERM-GENTS-01',
    terminalName: 'Gents POS Counter Terminal',
    provider: 'Commercial Bank',
    model: 'Verifone V200t',
    serialNumber: 'SN-001',
    tid: 'TID-001',
    settlementBankAccountId: 'ba-1',
    isActive: true,
    notes: 'Main terminal',
    createdById: 'admin-id',
    updatedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    settlementBankAccount: {
      id: 'ba-1',
      accountAlias: 'Commercial Bank - Gents Main',
      bankName: 'Commercial Bank of Ceylon',
      accountNumber: '1000889911',
    },
    sectionAssignments: [
      {
        id: 'sa-1',
        sectionId: 'sec-gents',
        cardTerminalId: 'ct-1',
        isDefault: true,
        isActive: true,
        section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
      },
    ],
  };

  beforeEach(async () => {
    prisma = {
      cardTerminal: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      bankAccount: {
        findUnique: jest.fn(),
      },
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CardTerminalsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<CardTerminalsService>(CardTerminalsService);
  });

  describe('findAll', () => {
    it('should return paginated card terminals', async () => {
      prisma.cardTerminal.count.mockResolvedValue(1);
      prisma.cardTerminal.findMany.mockResolvedValue([mockCardTerminal]);

      const result = await service.findAll({ page: 1, limit: 10 });
      expect(result.total).toBe(1);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].terminalCode).toBe('TERM-GENTS-01');
      expect(result.data[0].settlementBankAccount?.accountNumberMasked).toBe('•••• •••• 9911');
    });
  });

  describe('findById', () => {
    it('should return terminal if found', async () => {
      prisma.cardTerminal.findUnique.mockResolvedValue(mockCardTerminal);

      const result = await service.findById('ct-1');
      expect(result.id).toBe('ct-1');
      expect(result.terminalCode).toBe('TERM-GENTS-01');
    });

    it('should throw NotFoundException if not found', async () => {
      prisma.cardTerminal.findUnique.mockResolvedValue(null);

      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('should successfully create terminal and audit event', async () => {
      prisma.cardTerminal.findFirst.mockResolvedValue(null);
      prisma.bankAccount.findUnique.mockResolvedValue({ id: 'ba-1' });
      prisma.cardTerminal.create.mockResolvedValue(mockCardTerminal);

      const result = await service.create(
        {
          terminalCode: 'TERM-GENTS-01',
          terminalName: 'Gents POS Counter Terminal',
          provider: 'Commercial Bank',
          settlementBankAccountId: 'ba-1',
        },
        'admin-id',
      );

      expect(result.terminalCode).toBe('TERM-GENTS-01');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CARD_TERMINAL_CREATED',
        }),
      );
    });

    it('should reject duplicate terminal code', async () => {
      prisma.cardTerminal.findFirst.mockResolvedValue(mockCardTerminal);

      await expect(
        service.create({
          terminalCode: 'TERM-GENTS-01',
          terminalName: 'Another Terminal',
          provider: 'Commercial Bank',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject invalid settlement bank account ID', async () => {
      prisma.cardTerminal.findFirst.mockResolvedValue(null);
      prisma.bankAccount.findUnique.mockResolvedValue(null);

      await expect(
        service.create({
          terminalCode: 'TERM-NEW',
          terminalName: 'New Terminal',
          provider: 'Commercial Bank',
          settlementBankAccountId: 'invalid-ba',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('should update terminal details and audit', async () => {
      prisma.cardTerminal.findUnique.mockResolvedValue(mockCardTerminal);
      prisma.cardTerminal.update.mockResolvedValue({
        ...mockCardTerminal,
        terminalName: 'Updated Terminal Name',
      });

      const result = await service.update(
        'ct-1',
        { terminalName: 'Updated Terminal Name' },
        'admin-id',
      );
      expect(result.terminalName).toBe('Updated Terminal Name');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CARD_TERMINAL_UPDATED',
        }),
      );
    });
  });

  describe('changeStatus', () => {
    it('should toggle terminal status with reason', async () => {
      prisma.cardTerminal.findUnique.mockResolvedValue(mockCardTerminal);
      prisma.cardTerminal.update.mockResolvedValue({
        ...mockCardTerminal,
        isActive: false,
      });

      const result = await service.changeStatus(
        'ct-1',
        { isActive: false, reason: 'Maintenance' },
        'admin-id',
      );
      expect(result.isActive).toBe(false);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CARD_TERMINAL_STATUS_CHANGED',
        }),
      );
    });
  });

  describe('delete', () => {
    it('should reject deletion if terminal is assigned to sections', async () => {
      prisma.cardTerminal.findUnique.mockResolvedValue(mockCardTerminal);

      await expect(service.delete('ct-1', 'admin-id')).rejects.toThrow(ConflictException);
    });

    it('should safely delete if terminal has no section assignments', async () => {
      prisma.cardTerminal.findUnique.mockResolvedValue({
        ...mockCardTerminal,
        sectionAssignments: [],
      });
      prisma.cardTerminal.delete.mockResolvedValue(mockCardTerminal);

      const result = await service.delete('ct-1', 'admin-id');
      expect(result.success).toBe(true);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CARD_TERMINAL_DELETED',
        }),
      );
    });
  });
});
