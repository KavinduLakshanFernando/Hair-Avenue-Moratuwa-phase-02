import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import {
  CreateServiceCategoryDto,
  UpdateServiceCategoryDto,
  ServiceCategoryQueryDto,
  ServiceCategoryResponseDto,
} from './dto';

@Injectable()
export class ServiceCategoriesService {
  private readonly logger = new Logger(ServiceCategoriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(query: ServiceCategoryQueryDto): Promise<ServiceCategoryResponseDto[]> {
    const where: Record<string, unknown> = {};

    if (query.sectionId) {
      where.sectionId = query.sectionId;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.search) {
      where.name = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    const categories = await this.prisma.serviceCategory.findMany({
      where,
      orderBy: [
        { section: { code: 'asc' } },
        { name: 'asc' },
      ],
      include: {
        section: true,
        _count: {
          select: { services: true },
        },
      },
    });

    return categories.map((c) => this.toResponseDto(c));
  }

  async findById(id: string): Promise<ServiceCategoryResponseDto> {
    const category = await this.prisma.serviceCategory.findUnique({
      where: { id },
      include: {
        section: true,
        _count: {
          select: { services: true },
        },
      },
    });

    if (!category) {
      throw new NotFoundException(`Service category with ID ${id} not found`);
    }

    return this.toResponseDto(category);
  }

  async create(
    dto: CreateServiceCategoryDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<ServiceCategoryResponseDto> {
    const section = await this.prisma.section.findUnique({
      where: { id: dto.sectionId },
    });

    if (!section) {
      throw new NotFoundException(`Business section with ID ${dto.sectionId} not found`);
    }

    if (!section.isActive) {
      throw new BadRequestException(`Cannot create category under inactive section "${section.name}"`);
    }

    if (section.code === 'RETAIL') {
      throw new BadRequestException(
        'The Retail section is designated for retail product merchandise and inventory, not salon service categories.',
      );
    }

    const trimmedName = dto.name.trim();

    // Check unique category name within this section (case-insensitive)
    const existing = await this.prisma.serviceCategory.findFirst({
      where: {
        sectionId: dto.sectionId,
        name: { equals: trimmedName, mode: 'insensitive' },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Service category "${trimmedName}" already exists in ${section.name}`,
      );
    }

    const created = await this.prisma.serviceCategory.create({
      data: {
        sectionId: dto.sectionId,
        name: trimmedName,
        description: dto.description?.trim() || null,
        isActive: true,
      },
      include: {
        section: true,
        _count: {
          select: { services: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'SERVICE_CATEGORY_CREATED',
      status: 'SUCCESS',
      actorId,
      targetId: created.id,
      targetType: 'SERVICE_CATEGORY',
      details: {
        name: created.name,
        sectionCode: section.code,
        sectionId: section.id,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(created);
  }

  async update(
    id: string,
    dto: UpdateServiceCategoryDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<ServiceCategoryResponseDto> {
    const category = await this.prisma.serviceCategory.findUnique({
      where: { id },
      include: { section: true },
    });

    if (!category) {
      throw new NotFoundException(`Service category with ID ${id} not found`);
    }

    const updateData: { name?: string; description?: string | null } = {};

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (trimmedName.toLowerCase() !== category.name.toLowerCase()) {
        const existing = await this.prisma.serviceCategory.findFirst({
          where: {
            sectionId: category.sectionId,
            name: { equals: trimmedName, mode: 'insensitive' },
            id: { not: id },
          },
        });

        if (existing) {
          throw new ConflictException(
            `Service category "${trimmedName}" already exists in ${category.section.name}`,
          );
        }
      }
      updateData.name = trimmedName;
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description?.trim() || null;
    }

    const updated = await this.prisma.serviceCategory.update({
      where: { id },
      data: updateData,
      include: {
        section: true,
        _count: {
          select: { services: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'SERVICE_CATEGORY_UPDATED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'SERVICE_CATEGORY',
      details: {
        previous: { name: category.name, description: category.description },
        updated: updateData,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(updated);
  }

  async toggleStatus(
    id: string,
    isActive: boolean,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<ServiceCategoryResponseDto> {
    const category = await this.prisma.serviceCategory.findUnique({
      where: { id },
      include: { section: true },
    });

    if (!category) {
      throw new NotFoundException(`Service category with ID ${id} not found`);
    }

    const updated = await this.prisma.serviceCategory.update({
      where: { id },
      data: { isActive },
      include: {
        section: true,
        _count: {
          select: { services: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'SERVICE_CATEGORY_STATUS_CHANGED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'SERVICE_CATEGORY',
      details: {
        name: updated.name,
        previousIsActive: category.isActive,
        isActive,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(updated);
  }

  async delete(
    id: string,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<void> {
    const category = await this.prisma.serviceCategory.findUnique({
      where: { id },
      include: {
        _count: {
          select: { services: true },
        },
      },
    });

    if (!category) {
      throw new NotFoundException(`Service category with ID ${id} not found`);
    }

    if (category._count.services > 0) {
      throw new BadRequestException(
        `Cannot delete service category "${category.name}" because it is referenced by ${category._count.services} service(s). Deactivate it instead.`,
      );
    }

    await this.prisma.serviceCategory.delete({
      where: { id },
    });

    await this.auditService.logEvent({
      action: 'SERVICE_CATEGORY_DELETED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'SERVICE_CATEGORY',
      details: {
        name: category.name,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  private toResponseDto(record: {
    id: string;
    sectionId: string;
    name: string;
    description: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    section: {
      id: string;
      code: string;
      name: string;
    };
    _count: {
      services: number;
    };
  }): ServiceCategoryResponseDto {
    return {
      id: record.id,
      sectionId: record.sectionId,
      name: record.name,
      description: record.description,
      isActive: record.isActive,
      serviceCount: record._count.services,
      section: {
        id: record.section.id,
        code: record.section.code,
        name: record.section.name,
      },
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }
}

