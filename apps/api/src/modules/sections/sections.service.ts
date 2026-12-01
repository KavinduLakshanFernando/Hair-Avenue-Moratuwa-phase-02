import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { UpdateSectionDto, SectionResponseDto } from './dto';

@Injectable()
export class SectionsService {
  private readonly logger = new Logger(SectionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(query?: { isActive?: boolean }): Promise<SectionResponseDto[]> {
    const where: Record<string, unknown> = {};
    if (query?.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const sections = await this.prisma.section.findMany({
      where,
      orderBy: { code: 'asc' },
      include: {
        _count: {
          select: {
            categories: true,
            services: true,
            employeeAssignments: true,
          },
        },
      },
    });

    return sections.map((s) => this.toResponseDto(s));
  }

  async findById(id: string): Promise<SectionResponseDto> {
    const section = await this.prisma.section.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            categories: true,
            services: true,
            employeeAssignments: true,
          },
        },
      },
    });

    if (!section) {
      throw new NotFoundException(`Section with ID ${id} not found`);
    }

    return this.toResponseDto(section);
  }

  async findByCode(code: string): Promise<SectionResponseDto> {
    const normalizedCode = code.trim().toUpperCase();
    const section = await this.prisma.section.findUnique({
      where: { code: normalizedCode },
      include: {
        _count: {
          select: {
            categories: true,
            services: true,
            employeeAssignments: true,
          },
        },
      },
    });

    if (!section) {
      throw new NotFoundException(`Section with code ${normalizedCode} not found`);
    }

    return this.toResponseDto(section);
  }

  async update(
    id: string,
    dto: UpdateSectionDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<SectionResponseDto> {
    const section = await this.prisma.section.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            categories: true,
            services: true,
            employeeAssignments: true,
          },
        },
      },
    });

    if (!section) {
      throw new NotFoundException(`Section with ID ${id} not found`);
    }

    const updateData: { name?: string; description?: string | null } = {};

    if (dto.name !== undefined) {
      updateData.name = dto.name.trim();
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description?.trim() || null;
    }

    const updated = await this.prisma.section.update({
      where: { id },
      data: updateData,
      include: {
        _count: {
          select: {
            categories: true,
            services: true,
            employeeAssignments: true,
          },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'SECTION_UPDATED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'SECTION',
      details: {
        code: updated.code,
        previous: { name: section.name, description: section.description },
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
  ): Promise<SectionResponseDto> {
    const section = await this.prisma.section.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            categories: true,
            services: true,
            employeeAssignments: true,
          },
        },
      },
    });

    if (!section) {
      throw new NotFoundException(`Section with ID ${id} not found`);
    }

    if (section.isSystem && !isActive) {
      throw new BadRequestException(
        `Canonical system section "${section.code}" cannot be deactivated`,
      );
    }

    const updated = await this.prisma.section.update({
      where: { id },
      data: { isActive },
      include: {
        _count: {
          select: {
            categories: true,
            services: true,
            employeeAssignments: true,
          },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'SECTION_STATUS_CHANGED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'SECTION',
      details: {
        code: updated.code,
        previousIsActive: section.isActive,
        isActive,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(updated);
  }

  private toResponseDto(record: {
    id: string;
    code: string;
    name: string;
    description: string | null;
    isSystem: boolean;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    _count: {
      categories: number;
      services: number;
      employeeAssignments: number;
    };
  }): SectionResponseDto {
    return {
      id: record.id,
      code: record.code,
      name: record.name,
      description: record.description,
      isSystem: record.isSystem,
      isActive: record.isActive,
      categoryCount: record._count.categories,
      serviceCount: record._count.services,
      assignedEmployeeCount: record._count.employeeAssignments,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }
}
