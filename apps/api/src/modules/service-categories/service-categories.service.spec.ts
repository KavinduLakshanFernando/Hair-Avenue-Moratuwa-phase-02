import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ServiceCategoriesService } from './service-categories.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('ServiceCategoriesService', () => {
  let service: ServiceCategoriesService;
  let prisma: any;
  let auditService: any;

  const mockSectionGents = {
    id: 'sec-gents',
    code: 'GENTS',
    name: 'Gents Section',
    isActive: true,
  };

  const mockSectionRetail = {
    id: 'sec-retail',
    code: 'RETAIL',
    name: 'Retail Section',
    isActive: true,
  };

  const mockCategory = {
    id: 'cat-1',
    sectionId: 'sec-gents',
    name: 'Hair',
    description: 'Hair services',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    section: mockSectionGents,
    _count: { services: 5 },
  };

  beforeEach(async () => {
    prisma = {
      section: {
        findUnique: jest.fn(),
      },
      serviceCategory: {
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
        ServiceCategoriesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<ServiceCategoriesService>(ServiceCategoriesService);
  });

  describe('create', () => {
    it('should successfully create a category under a salon section', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSectionGents);
      prisma.serviceCategory.findFirst.mockResolvedValue(null);
      prisma.serviceCategory.create.mockResolvedValue(mockCategory);

      const result = await service.create(
        { sectionId: 'sec-gents', name: 'Hair', description: 'Hair services' },
        'admin-1',
      );

      expect(result.id).toBe('cat-1');
      expect(result.name).toBe('Hair');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SERVICE_CATEGORY_CREATED',
        }),
      );
    });

    it('should disallow creating a service category under RETAIL section', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSectionRetail);

      await expect(
        service.create(
          { sectionId: 'sec-retail', name: 'Hair Products' },
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject duplicate category name in the same section (case-insensitive)', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSectionGents);
      prisma.serviceCategory.findFirst.mockResolvedValue(mockCategory);

      await expect(
        service.create(
          { sectionId: 'sec-gents', name: 'hair' },
          'admin-1',
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('delete', () => {
    it('should prevent deletion if category contains linked services', async () => {
      prisma.serviceCategory.findUnique.mockResolvedValue({
        ...mockCategory,
        _count: { services: 3 },
      });

      await expect(service.delete('cat-1', 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should delete category if no services are linked', async () => {
      prisma.serviceCategory.findUnique.mockResolvedValue({
        ...mockCategory,
        _count: { services: 0 },
      });
      prisma.serviceCategory.delete.mockResolvedValue(mockCategory);

      await service.delete('cat-1', 'admin-1');

      expect(prisma.serviceCategory.delete).toHaveBeenCalledWith({
        where: { id: 'cat-1' },
      });
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SERVICE_CATEGORY_DELETED',
        }),
      );
    });
  });
});

