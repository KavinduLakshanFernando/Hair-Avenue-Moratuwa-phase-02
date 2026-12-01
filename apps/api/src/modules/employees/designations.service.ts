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
  CreateDesignationDto,
  UpdateDesignationDto,
  DesignationResponseDto,
} from './dto';

@Injectable()
export class DesignationsService {
  private readonly logger = new Logger(DesignationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(query?: { isActive?: boolean }): Promise<DesignationResponseDto[]> {
    const where: Record<string, unknown> = {};
    if (query?.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const designations = await this.prisma.employeeDesignation.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { employees: true },
        },
      },
    });

    return designations.map((d) => this.toResponseDto(d, d._count.employees));
  }

  async findById(id: string): Promise<DesignationResponseDto> {
    const designation = await this.prisma.employeeDesignation.findUnique({
      where: { id },
      include: {
        _count: {
          select: { employees: true },
        },
      },
    });

    if (!designation) {
      throw new NotFoundException(`Designation with ID ${id} not found`);
    }

    return this.toResponseDto(designation, designation._count.employees);
  }

  async create(
    dto: CreateDesignationDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<DesignationResponseDto> {
    const trimmedName = dto.name.trim();

    const existing = await this.prisma.employeeDesignation.findFirst({
      where: {
        name: { equals: trimmedName, mode: 'insensitive' },
      },
    });

    if (existing) {
      throw new ConflictException(`Designation "${trimmedName}" already exists`);
    }

    const created = await this.prisma.employeeDesignation.create({
      data: {
        name: trimmedName,
        description: dto.description?.trim() || null,
        canPerformServices: dto.canPerformServices ?? false,
        isActive: true,
      },
    });

    await this.auditService.logEvent({
      action: 'DESIGNATION_CREATED',
      status: 'SUCCESS',
      actorId,
      targetId: created.id,
      targetType: 'EMPLOYEE_DESIGNATION',
      details: {
        name: created.name,
        description: created.description,
        canPerformServices: created.canPerformServices,
        isActive: created.isActive,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(created, 0);
  }

  async update(
    id: string,
    dto: UpdateDesignationDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<DesignationResponseDto> {
    const designation = await this.prisma.employeeDesignation.findUnique({
      where: { id },
      include: {
        _count: {
          select: { employees: true },
        },
      },
    });

    if (!designation) {
      throw new NotFoundException(`Designation with ID ${id} not found`);
    }

    const updateData: {
      name?: string;
      description?: string | null;
      canPerformServices?: boolean;
    } = {};

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (trimmedName.toLowerCase() !== designation.name.toLowerCase()) {
        const existing = await this.prisma.employeeDesignation.findFirst({
          where: {
            name: { equals: trimmedName, mode: 'insensitive' },
            id: { not: id },
          },
        });

        if (existing) {
          throw new ConflictException(`Designation "${trimmedName}" already exists`);
        }
      }
      updateData.name = trimmedName;
    }

    if (dto.description !== undefined) {
      updateData.description = dto.description?.trim() || null;
    }

    if (dto.canPerformServices !== undefined) {
      updateData.canPerformServices = dto.canPerformServices;
    }

    const updated = await this.prisma.employeeDesignation.update({
      where: { id },
      data: updateData,
      include: {
        _count: {
          select: { employees: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'DESIGNATION_UPDATED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'EMPLOYEE_DESIGNATION',
      details: {
        previous: {
          name: designation.name,
          description: designation.description,
          isActive: designation.isActive,
        },
        updated: updateData,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(updated, updated._count.employees);
  }

  async toggleStatus(
    id: string,
    isActive: boolean,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<DesignationResponseDto> {
    const designation = await this.prisma.employeeDesignation.findUnique({
      where: { id },
    });

    if (!designation) {
      throw new NotFoundException(`Designation with ID ${id} not found`);
    }

    const updated = await this.prisma.employeeDesignation.update({
      where: { id },
      data: { isActive },
      include: {
        _count: {
          select: { employees: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'DESIGNATION_STATUS_CHANGED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'EMPLOYEE_DESIGNATION',
      details: {
        name: updated.name,
        previousIsActive: designation.isActive,
        isActive,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toResponseDto(updated, updated._count.employees);
  }

  async delete(
    id: string,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<void> {
    const designation = await this.prisma.employeeDesignation.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            employees: true,
            historyAsCurrent: true,
            historyAsPrevious: true,
          },
        },
      },
    });

    if (!designation) {
      throw new NotFoundException(`Designation with ID ${id} not found`);
    }

    const totalReferences =
      designation._count.employees +
      designation._count.historyAsCurrent +
      designation._count.historyAsPrevious;

    if (totalReferences > 0) {
      throw new BadRequestException(
        `Cannot delete designation "${designation.name}" because it is referenced by existing employee records or historical transitions (${totalReferences} references). Deactivate it instead.`,
      );
    }

    await this.prisma.employeeDesignation.delete({
      where: { id },
    });

    await this.auditService.logEvent({
      action: 'DESIGNATION_DELETED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'EMPLOYEE_DESIGNATION',
      details: {
        name: designation.name,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  private toResponseDto(
    record: {
      id: string;
      name: string;
      description: string | null;
      canPerformServices: boolean;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    employeeCount = 0,
  ): DesignationResponseDto {
    return {
      id: record.id,
      name: record.name,
      description: record.description,
      canPerformServices: record.canPerformServices,
      isActive: record.isActive,
      employeeCount,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }
}
