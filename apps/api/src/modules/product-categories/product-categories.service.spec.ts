import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ProductCategoriesService } from './product-categories.service';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

describe('ProductCategoriesService', () => {
  let service: ProductCategoriesService;
  let prisma: any;
  let auditService: any;

  const mockUser: CurrentUserDto = {
    id: 'user-stock-1',
    username: 'stockkeeper',
    fullName: 'Stock Keeper',
    email: 'stockkeeper@hairavenue.local',
    isActive: true,
    roles: ['STOCK_KEEPER'],
    permissions: ['product_categories.manage', 'product_categories.read'],
  };

  const mockCategory = {
    id: 'cat-uuid-1',
    name: 'Hair Care',
    description: 'Shampoos and conditioners',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    _count: { products: 2 },
  };

  beforeEach(async () => {
    prisma = {
      productCategory: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      product: {
        count: jest.fn(),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ nextval: '1' }]),
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductCategoriesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<ProductCategoriesService>(ProductCategoriesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return all categories with product count', async () => {
      prisma.productCategory.findMany.mockResolvedValue([mockCategory]);

      const result = await service.findAll({});
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Hair Care');
      expect(result[0].productCount).toBe(2);
    });
  });

  describe('create', () => {
    it('should create a new category if name is unique', async () => {
      prisma.productCategory.findFirst.mockResolvedValue(null);
      prisma.productCategory.create.mockResolvedValue({
        ...mockCategory,
        name: 'Styling Gel',
        _count: { products: 0 },
      });

      const result = await service.create(
        { name: 'Styling Gel', description: 'Strong hold gels' },
        mockUser,
      );

      expect(result.name).toBe('Styling Gel');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PRODUCT_CATEGORY_CREATE',
          status: 'SUCCESS',
        }),
      );
    });

    it('should throw ConflictException if category name already exists (case-insensitive)', async () => {
      prisma.productCategory.findFirst.mockResolvedValue(mockCategory);

      await expect(
        service.create({ name: 'hair care' }, mockUser),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('delete', () => {
    it('should throw ConflictException if category has products assigned', async () => {
      prisma.productCategory.findUnique.mockResolvedValue(mockCategory);
      prisma.product.count.mockResolvedValue(3);

      await expect(service.delete('cat-uuid-1', mockUser)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should delete category if 0 products assigned', async () => {
      prisma.productCategory.findUnique.mockResolvedValue({
        ...mockCategory,
        _count: { products: 0 },
      });
      prisma.product.count.mockResolvedValue(0);
      prisma.productCategory.delete.mockResolvedValue({
        ...mockCategory,
        _count: { products: 0 },
      });

      const result = await service.delete('cat-uuid-1', mockUser);
      expect(result.success).toBe(true);
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PRODUCT_CATEGORY_DELETE',
          status: 'SUCCESS',
        }),
      );
    });
  });
});
