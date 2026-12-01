import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ServicesService } from './services.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';

describe('ServicesService', () => {
  let service: ServicesService;
  let prisma: any;
  let auditService: any;

  const mockSection = {
    id: 'sec-gents',
    code: 'GENTS',
    name: 'Gents Section',
    isActive: true,
  };

  const mockCategory = {
    id: 'cat-1',
    sectionId: 'sec-gents',
    name: 'Hair Cuts',
    isActive: true,
  };

  const mockService = {
    id: 'srv-1',
    serviceCode: 'SRV-GENT-001',
    name: 'Executive Haircut',
    description: 'Precision cut with styling',
    price: new Prisma.Decimal('2500.00'),
    durationMinutes: 45,
    sectionId: 'sec-gents',
    categoryId: 'cat-1',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    section: mockSection,
    category: mockCategory,
  };

  beforeEach(async () => {
    prisma = {
      section: {
        findUnique: jest.fn(),
      },
      serviceCategory: {
        findUnique: jest.fn(),
      },
      service: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServicesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<ServicesService>(ServicesService);
  });

  describe('create', () => {
    const createDto = {
      serviceCode: 'SRV-GENT-001',
      name: 'Executive Haircut',
      price: 2500.0,
      durationMinutes: 45,
      sectionId: 'sec-gents',
      categoryId: 'cat-1',
      description: 'Precision cut with styling',
    };

    it('should successfully create a service with valid decimal price and category', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSection);
      prisma.serviceCategory.findUnique.mockResolvedValue(mockCategory);
      prisma.service.findFirst.mockResolvedValue(null);
      prisma.service.create.mockResolvedValue(mockService);

      const result = await service.create(createDto, 'admin-1', { ipAddress: '127.0.0.1' });

      expect(result.serviceCode).toBe('SRV-GENT-001');
      expect(result.price).toBe(2500);
      expect(result.durationMinutes).toBe(45);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SERVICE_CREATED',
          status: 'SUCCESS',
        }),
      );
    });

    it('should throw ConflictException if service code is duplicate', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSection);
      prisma.serviceCategory.findUnique.mockResolvedValue(mockCategory);
      prisma.service.findFirst.mockResolvedValue(mockService);

      await expect(service.create(createDto, 'admin-1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw BadRequestException if price is negative', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSection);
      prisma.serviceCategory.findUnique.mockResolvedValue(mockCategory);
      prisma.service.findFirst.mockResolvedValue(null);

      await expect(
        service.create({ ...createDto, price: -500 }, 'admin-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if category does not belong to section', async () => {
      prisma.section.findUnique.mockResolvedValue(mockSection);
      prisma.serviceCategory.findUnique.mockResolvedValue({
        ...mockCategory,
        sectionId: 'sec-ladies',
      });

      await expect(service.create(createDto, 'admin-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('updatePrice', () => {
    it('should update service price and log audit difference', async () => {
      prisma.service.findUnique.mockResolvedValue(mockService);
      prisma.service.update.mockResolvedValue({
        ...mockService,
        price: new Prisma.Decimal('3000.00'),
      });

      const result = await service.updatePrice(
        'srv-1',
        { price: 3000.0, reason: 'Annual review' },
        'admin-1',
      );

      expect(result.price).toBe(3000);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SERVICE_PRICE_CHANGED',
          details: expect.objectContaining({
            previousPrice: 2500,
            newPrice: 3000,
            difference: 500,
            reason: 'Annual review',
          }),
        }),
      );
    });

    it('should reject negative price adjustment', async () => {
      prisma.service.findUnique.mockResolvedValue(mockService);

      await expect(
        service.updatePrice('srv-1', { price: -100 }, 'admin-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('toggleStatus', () => {
    it('should toggle service active status', async () => {
      prisma.service.findUnique.mockResolvedValue(mockService);
      prisma.service.update.mockResolvedValue({
        ...mockService,
        isActive: false,
      });

      const result = await service.toggleStatus(
        'srv-1',
        { isActive: false, reason: 'Seasonal hold' },
        'admin-1',
      );

      expect(result.isActive).toBe(false);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SERVICE_STATUS_CHANGED',
        }),
      );
    });

    it('should reject activation if parent section is inactive', async () => {
      prisma.service.findUnique.mockResolvedValue({
        ...mockService,
        section: { ...mockSection, isActive: false },
      });

      await expect(
        service.toggleStatus('srv-1', { isActive: true }, 'admin-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

