import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import {
  CreateProductCategoryDto,
  UpdateProductCategoryDto,
  ToggleProductCategoryStatusDto,
  ProductCategoryFilterDto,
  ProductCategoryResponseDto,
} from './dto';

@Injectable()
export class ProductCategoriesService {
  private readonly logger = new Logger(ProductCategoriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(filter: ProductCategoryFilterDto): Promise<ProductCategoryResponseDto[]> {
    const where: Record<string, unknown> = {};

    if (filter.isActive !== undefined) {
      where.isActive = filter.isActive;
    }

    if (filter.search) {
      const searchTerm = filter.search.trim();
      where.OR = [
        { name: { contains: searchTerm, mode: 'insensitive' } },
        { description: { contains: searchTerm, mode: 'insensitive' } },
      ];
    }

    const categories = await this.prisma.productCategory.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    return categories.map((c) => this.mapToResponse(c));
  }

  async findById(id: string): Promise<ProductCategoryResponseDto> {
    const category = await this.prisma.productCategory.findUnique({
      where: { id },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    if (!category) {
      throw new NotFoundException(`Product category with ID ${id} not found`);
    }

    return this.mapToResponse(category);
  }

  async create(dto: CreateProductCategoryDto, user: CurrentUserDto): Promise<ProductCategoryResponseDto> {
    const normalizedName = dto.name.trim();

    // Check for unique category name (case-insensitive)
    const existing = await this.prisma.productCategory.findFirst({
      where: {
        name: { equals: normalizedName, mode: 'insensitive' },
      },
    });

    if (existing) {
      throw new ConflictException(`Product category "${normalizedName}" already exists`);
    }

    const codeRow = await this.prisma.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('product_category_code_seq')::text AS nextval
    `;
    const categoryCode = parseInt(codeRow[0]?.nextval ?? '1', 10);

    const category = await this.prisma.productCategory.create({
      data: {
        categoryCode,
        name: normalizedName,
        description: dto.description?.trim() || null,
        createdById: user.id,
        updatedById: user.id,
      },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_CATEGORY_CREATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: category.id,
      targetType: 'PRODUCT_CATEGORY',
      details: { name: category.name },
    });

    this.logger.log(`Product category "${category.name}" created by ${user.username}`);
    return this.mapToResponse(category);
  }

  async update(id: string, dto: UpdateProductCategoryDto, user: CurrentUserDto): Promise<ProductCategoryResponseDto> {
    const category = await this.prisma.productCategory.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException(`Product category with ID ${id} not found`);
    }

    if (dto.name && dto.name.trim().toLowerCase() !== category.name.toLowerCase()) {
      const existing = await this.prisma.productCategory.findFirst({
        where: {
          name: { equals: dto.name.trim(), mode: 'insensitive' },
          id: { not: id },
        },
      });

      if (existing) {
        throw new ConflictException(`Product category "${dto.name.trim()}" already exists`);
      }
    }

    const updated = await this.prisma.productCategory.update({
      where: { id },
      data: {
        name: dto.name ? dto.name.trim() : undefined,
        description:
          dto.description !== undefined
            ? dto.description == null
              ? null
              : dto.description.trim() || null
            : undefined,
        isActive: dto.isActive !== undefined ? dto.isActive : undefined,
        updatedById: user.id,
      },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_CATEGORY_UPDATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: updated.id,
      targetType: 'PRODUCT_CATEGORY',
      details: {
        previous: { name: category.name, isActive: category.isActive },
        updated: { name: updated.name, isActive: updated.isActive },
      },
    });

    return this.mapToResponse(updated);
  }

  async toggleStatus(id: string, dto: ToggleProductCategoryStatusDto, user: CurrentUserDto): Promise<ProductCategoryResponseDto> {
    const category = await this.prisma.productCategory.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException(`Product category with ID ${id} not found`);
    }

    const updated = await this.prisma.productCategory.update({
      where: { id },
      data: {
        isActive: dto.isActive,
        updatedById: user.id,
      },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_CATEGORY_STATUS_TOGGLE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: updated.id,
      targetType: 'PRODUCT_CATEGORY',
      details: { previousStatus: category.isActive, newStatus: updated.isActive },
    });

    return this.mapToResponse(updated);
  }

  async delete(id: string, user: CurrentUserDto): Promise<{ success: boolean; message: string }> {
    const category = await this.prisma.productCategory.findUnique({
      where: { id },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    if (!category) {
      throw new NotFoundException(`Product category with ID ${id} not found`);
    }

    if (category._count.products > 0) {
      throw new ConflictException(
        `Cannot delete product category "${category.name}" because it is referenced by ${category._count.products} product(s). Deactivate it instead.`,
      );
    }

    await this.prisma.productCategory.delete({
      where: { id },
    });

    await this.auditService.logEvent({
      action: 'PRODUCT_CATEGORY_DELETE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'PRODUCT_CATEGORY',
      details: { name: category.name },
    });

    return {
      success: true,
      message: `Product category "${category.name}" deleted successfully`,
    };
  }

  private mapToResponse(c: any): ProductCategoryResponseDto {
    return {
      id: c.id,
      categoryCode: c.categoryCode,
      name: c.name,
      description: c.description,
      isActive: c.isActive,
      productCount: c._count?.products ?? 0,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }
}
