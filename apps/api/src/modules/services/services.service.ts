import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import {
  CreateServiceDto,
  PaginatedServicesResponseDto,
  ServiceQueryDto,
  ServiceResponseDto,
  ToggleServiceStatusDto,
  UpdateServiceDto,
  UpdateServicePriceDto,
} from './dto';

@Injectable()
export class ServicesService {
  private readonly logger = new Logger(ServicesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(query: ServiceQueryDto): Promise<PaginatedServicesResponseDto> {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 10));
    const skip = (page - 1) * limit;

    const where: Prisma.ServiceWhereInput = {};

    if (query.sectionId) {
      where.sectionId = query.sectionId;
    }

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.search) {
      const searchTerm = query.search.trim();
      where.OR = [
        { serviceCode: { contains: searchTerm, mode: 'insensitive' } },
        { name: { contains: searchTerm, mode: 'insensitive' } },
      ];
    }

    const [total, services] = await Promise.all([
      this.prisma.service.count({ where }),
      this.prisma.service.findMany({
        where,
        skip,
        take: limit,
        orderBy: [
          { section: { code: 'asc' } },
          { category: { name: 'asc' } },
          { name: 'asc' },
        ],
        include: {
          section: true,
          category: true,
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items: services.map((s) => this.toResponseDto(s)),
      total,
      page,
      limit,
      totalPages,
    };
  }

  async findById(id: string): Promise<ServiceResponseDto> {
    const service = await this.prisma.service.findUnique({
      where: { id },
      include: {
        section: true,
        category: true,
      },
    });

    if (!service) {
      throw new NotFoundException(`Service with ID ${id} not found`);
    }

    return this.toResponseDto(service);
  }

  async create(
    dto: CreateServiceDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<ServiceResponseDto> {
    // 1. Verify business section
    const section = await this.prisma.section.findUnique({
      where: { id: dto.sectionId },
    });

    if (!section) {
      throw new NotFoundException(`Business section with ID ${dto.sectionId} not found`);
    }

    if (!section.isActive) {
      throw new BadRequestException(`Cannot create service in inactive section "${section.name}"`);
    }

    if (section.code === 'RETAIL') {
      throw new BadRequestException(
        'The Retail section is reserved strictly for retail merchandise sales, not salon services.',
      );
    }

    // 2. Verify service category
    const category = await this.prisma.serviceCategory.findUnique({
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new NotFoundException(`Service category with ID ${dto.categoryId} not found`);
    }

    if (!category.isActive) {
      throw new BadRequestException(`Cannot create service under inactive category "${category.name}"`);
    }

    if (category.sectionId !== dto.sectionId) {
      throw new BadRequestException(
        `Category "${category.name}" does not belong to section "${section.name}"`,
      );
    }

    // 3. Check unique serviceCode (case-insensitive)
    const upperCode = dto.serviceCode.trim().toUpperCase();
    const existingCode = await this.prisma.service.findFirst({
      where: {
        serviceCode: { equals: upperCode, mode: 'insensitive' },
      },
    });

    if (existingCode) {
      throw new ConflictException(`Service code "${upperCode}" already exists`);
    }

    // 4. Validate non-negative monetary price
    if (dto.price < 0) {
      throw new BadRequestException('Service price must be a non-negative number');
    }

    const decimalPrice = new Prisma.Decimal(dto.price.toFixed(2));

    const created = await this.prisma.service.create({
      data: {
        serviceCode: upperCode,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        price: decimalPrice,
        durationMinutes: dto.durationMinutes ?? null,
        imageUrl: dto.imageUrl?.trim() || null,
        sectionId: dto.sectionId,
        categoryId: dto.categoryId,
        isActive: true,
        createdById: actorId,
        updatedById: actorId,
      },
      include: {
        section: true,
        category: true,
      },
    });

    await this.auditService.logEvent({
      action: 'SERVICE_CREATED',
      status: 'SUCCESS',
      actorId,
      targetId: created.id,
      targetType: 'SERVICE',
      details: {
        serviceCode: created.serviceCode,
        name: created.name,
        price: Number(created.price),
        durationMinutes: created.durationMinutes,
        sectionCode: section.code,
        sectionId: section.id,
        categoryId: category.id,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(created);
  }

  async update(
    id: string,
    dto: UpdateServiceDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<ServiceResponseDto> {
    const existing = await this.prisma.service.findUnique({
      where: { id },
      include: {
        section: true,
        category: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Service with ID ${id} not found`);
    }

    const updateData: Prisma.ServiceUpdateInput = {
      updatedById: actorId,
    };

    if (dto.name !== undefined) {
      updateData.name = dto.name.trim();
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description?.trim() || null;
    }

    if (dto.durationMinutes !== undefined) {
      updateData.durationMinutes = dto.durationMinutes;
    }

    if (dto.imageUrl !== undefined) {
      updateData.imageUrl = dto.imageUrl ? dto.imageUrl.trim() : null;
    }

    if (dto.categoryId && dto.categoryId !== existing.categoryId) {
      const newCategory = await this.prisma.serviceCategory.findUnique({
        where: { id: dto.categoryId },
      });

      if (!newCategory) {
        throw new NotFoundException(`Service category with ID ${dto.categoryId} not found`);
      }

      if (!newCategory.isActive) {
        throw new BadRequestException(
          `Cannot move service into inactive category "${newCategory.name}"`,
        );
      }

      if (newCategory.sectionId !== existing.sectionId) {
        throw new BadRequestException(
          `New category belongs to a different section. Services cannot be cross-moved across business sections directly.`,
        );
      }

      updateData.category = { connect: { id: dto.categoryId } };
    }

    const updated = await this.prisma.service.update({
      where: { id },
      data: updateData,
      include: {
        section: true,
        category: true,
      },
    });

    await this.auditService.logEvent({
      action: 'SERVICE_UPDATED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'SERVICE',
      details: {
        previous: {
          name: existing.name,
          description: existing.description,
          durationMinutes: existing.durationMinutes,
          categoryId: existing.categoryId,
        },
        updated: {
          name: updated.name,
          description: updated.description,
          durationMinutes: updated.durationMinutes,
          categoryId: updated.categoryId,
        },
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(updated);
  }

  async updatePrice(
    id: string,
    dto: UpdateServicePriceDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<ServiceResponseDto> {
    const existing = await this.prisma.service.findUnique({
      where: { id },
      include: {
        section: true,
        category: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Service with ID ${id} not found`);
    }

    if (dto.price < 0) {
      throw new BadRequestException('Service price must be a non-negative number');
    }

    const previousPrice = Number(existing.price);
    const newPriceDecimal = new Prisma.Decimal(dto.price.toFixed(2));
    const newPriceNumber = Number(newPriceDecimal);
    const difference = Number((newPriceNumber - previousPrice).toFixed(2));

    const updated = await this.prisma.service.update({
      where: { id },
      data: {
        price: newPriceDecimal,
        updatedById: actorId,
      },
      include: {
        section: true,
        category: true,
      },
    });

    await this.auditService.logEvent({
      action: 'SERVICE_PRICE_CHANGED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'SERVICE',
      details: {
        serviceCode: updated.serviceCode,
        serviceName: updated.name,
        previousPrice,
        newPrice: newPriceNumber,
        difference,
        reason: dto.reason || 'Price adjustment',
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(updated);
  }

  async toggleStatus(
    id: string,
    dto: ToggleServiceStatusDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<ServiceResponseDto> {
    const existing = await this.prisma.service.findUnique({
      where: { id },
      include: {
        section: true,
        category: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Service with ID ${id} not found`);
    }

    // If attempting to activate, ensure parent category and section are active
    if (dto.isActive) {
      if (!existing.section.isActive) {
        throw new BadRequestException(
          `Cannot activate service because its parent section "${existing.section.name}" is inactive`,
        );
      }
      if (!existing.category.isActive) {
        throw new BadRequestException(
          `Cannot activate service because its parent category "${existing.category.name}" is inactive`,
        );
      }
    }

    const updated = await this.prisma.service.update({
      where: { id },
      data: {
        isActive: dto.isActive,
        updatedById: actorId,
      },
      include: {
        section: true,
        category: true,
      },
    });

    await this.auditService.logEvent({
      action: 'SERVICE_STATUS_CHANGED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'SERVICE',
      details: {
        serviceCode: updated.serviceCode,
        previousStatus: existing.isActive,
        newStatus: updated.isActive,
        reason: dto.reason || null,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(updated);
  }

  async remove(
    id: string,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<{ success: boolean; message: string }> {
    const existing = await this.prisma.service.findUnique({
      where: { id },
      include: {
        appointmentServices: { select: { id: true }, take: 1 },
        invoiceLines: { select: { id: true }, take: 1 },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Service with ID ${id} not found`);
    }

    // If service has appointment or invoice history, prevent hard delete or mark inactive
    if (existing.appointmentServices.length > 0 || existing.invoiceLines.length > 0) {
      // Soft-delete: mark inactive
      await this.prisma.service.update({
        where: { id },
        data: { isActive: false, updatedById: actorId },
      });
      await this.auditService.logEvent({
        action: 'SERVICE_DEACTIVATED_ON_DELETE',
        status: 'SUCCESS',
        actorId,
        targetId: existing.id,
        targetType: 'SERVICE',
        details: { serviceCode: existing.serviceCode, name: existing.name },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return {
        success: true,
        message: 'Service has booking or invoice history; marked as Inactive instead of deleting.',
      };
    }

    // Hard delete if no transactions
    await this.prisma.service.delete({ where: { id } });

    await this.auditService.logEvent({
      action: 'SERVICE_DELETED',
      status: 'SUCCESS',
      actorId,
      targetId: existing.id,
      targetType: 'SERVICE',
      details: { serviceCode: existing.serviceCode, name: existing.name },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { success: true, message: 'Service deleted successfully' };
  }

  private toResponseDto(service: {
    id: string;
    serviceCode: string;
    name: string;
    description: string | null;
    price: Prisma.Decimal;
    durationMinutes: number | null;
    imageUrl?: string | null;
    sectionId: string;
    categoryId: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    section: { id: string; code: string; name: string };
    category: { id: string; name: string };
  }): ServiceResponseDto {
    return {
      id: service.id,
      serviceCode: service.serviceCode,
      name: service.name,
      description: service.description,
      price: Number(service.price),
      durationMinutes: service.durationMinutes,
      imageUrl: service.imageUrl || null,
      sectionId: service.sectionId,
      categoryId: service.categoryId,
      isActive: service.isActive,
      section: {
        id: service.section.id,
        code: service.section.code,
        name: service.section.name,
      },
      category: {
        id: service.category.id,
        name: service.category.name,
      },
      createdAt: service.createdAt.toISOString(),
      updatedAt: service.updatedAt.toISOString(),
    };
  }
}

