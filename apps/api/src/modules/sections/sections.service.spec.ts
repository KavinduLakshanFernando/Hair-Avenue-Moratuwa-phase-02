import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SectionsService } from './sections.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('SectionsService', () => {
  let service: SectionsService;
  let prisma: any;
  let auditService: any;

  const mockSection = {
    id: 'sec-1',
    code: 'GENTS',
    name: 'Gents Section',
    description: 'Men grooming services',
    isSystem: true,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    _count: {
      categories: 3,
      services: 12,
      employeeAssignments: 5,
    },
  };

  beforeEach(async () => {
    prisma = {
      section: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SectionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<SectionsService>(SectionsService);
  });

  describe('findAll', () => {
    it('should return all canonical sections with summary counts', async () => {
      prisma.section.findMany.mockResolvedValue([mockSection]);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
      expect(result[0].code).toBe('GENTS');
      expect(result[0].categoryCount).toBe(3);
      expect(result[0].serviceCount).toBe(12);
      expect(result[0].assignedEmployeeCount).toBe(5);
    });
  });

  describe('findById', () => {
    it('should return section details when valid ID is provided', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSection);

      const result = await service.findById('sec-1');
      expect(result.id).toBe('sec-1');
      expect(result.name).toBe('Gents Section');
    });

    it('should throw NotFoundException if section is not found', async () => {
      prisma.section.findUnique.mockResolvedValue(null);

      await expect(service.findById('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update display name and description and log audit event', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSection);
      prisma.section.update.mockResolvedValue({
        ...mockSection,
        name: 'Updated Gents Salon',
        description: 'Updated description',
      });

      const result = await service.update(
        'sec-1',
        { name: 'Updated Gents Salon', description: 'Updated description' },
        'admin-1',
      );

      expect(result.name).toBe('Updated Gents Salon');
      expect(prisma.section.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'sec-1' },
          data: expect.objectContaining({
            name: 'Updated Gents Salon',
          }),
        }),
      );
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SECTION_UPDATED',
          status: 'SUCCESS',
        }),
      );
    });
  });

  describe('toggleStatus', () => {
    it('should disallow deactivating canonical system sections', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSection);

      await expect(
        service.toggleStatus('sec-1', false, 'admin-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow updating status on non-system sections', async () => {
      const customSection = { ...mockSection, isSystem: false };
      prisma.section.findUnique.mockResolvedValue(customSection);
      prisma.section.update.mockResolvedValue({
        ...customSection,
        isActive: false,
      });

      const result = await service.toggleStatus(
        'sec-1',
        false,
        'admin-1',
      );
      expect(result.isActive).toBe(false);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SECTION_STATUS_CHANGED',
        }),
      );
    });
  });
});
