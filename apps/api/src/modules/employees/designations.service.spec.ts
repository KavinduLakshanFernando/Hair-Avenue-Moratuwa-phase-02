import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DesignationsService } from './designations.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('DesignationsService', () => {
  let service: DesignationsService;
  let prisma: any;
  let auditService: any;

  const mockDesignation = {
    id: 'desig-1',
    name: 'Hairdresser',
    description: 'Salon stylist',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    _count: { employees: 5, historyAsCurrent: 2, historyAsPrevious: 1 },
  };

  beforeEach(async () => {
    prisma = {
      employeeDesignation: {
        findMany: jest.fn(),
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
        DesignationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<DesignationsService>(DesignationsService);
  });

  describe('findAll', () => {
    it('should return list of designations with employeeCount', async () => {
      prisma.employeeDesignation.findMany.mockResolvedValue([mockDesignation]);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Hairdresser');
      expect(result[0].employeeCount).toBe(5);
    });
  });

  describe('create', () => {
    it('should create designation and log audit event', async () => {
      prisma.employeeDesignation.findFirst.mockResolvedValue(null);
      prisma.employeeDesignation.create.mockResolvedValue({
        id: 'desig-2',
        name: 'Colorist',
        description: 'Color specialist',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.create(
        { name: 'Colorist', description: 'Color specialist' },
        'admin-1',
      );

      expect(result.name).toBe('Colorist');
      expect(result.employeeCount).toBe(0);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DESIGNATION_CREATED',
        }),
      );
    });

    it('should throw ConflictException if designation name already exists', async () => {
      prisma.employeeDesignation.findFirst.mockResolvedValue(mockDesignation);

      await expect(
        service.create({ name: 'Hairdresser' }, 'admin-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('delete', () => {
    it('should reject deletion if designation is referenced by employees or history', async () => {
      prisma.employeeDesignation.findUnique.mockResolvedValue(mockDesignation);

      await expect(service.delete('desig-1', 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should successfully delete unreferenced designation', async () => {
      prisma.employeeDesignation.findUnique.mockResolvedValue({
        ...mockDesignation,
        _count: { employees: 0, historyAsCurrent: 0, historyAsPrevious: 0 },
      });
      prisma.employeeDesignation.delete.mockResolvedValue({});

      await service.delete('desig-1', 'admin-1');

      expect(prisma.employeeDesignation.delete).toHaveBeenCalledWith({
        where: { id: 'desig-1' },
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DESIGNATION_DELETED',
        }),
      );
    });
  });
});

