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
  RoleResponseDto,
  RoleDetailResponseDto,
  PermissionResponseDto,
} from './dto/role-response.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignRolePermissionsDto } from './dto/assign-role-permissions.dto';

@Injectable()
export class RolesService {
  private readonly logger = new Logger(RolesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAllRoles(query?: {
    search?: string;
    isActive?: boolean;
  }): Promise<RoleResponseDto[]> {
    const where: Record<string, unknown> = {};

    if (query?.search) {
      const s = query.search.toLowerCase().trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
      ];
    }

    if (query?.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const roles = await this.prisma.role.findMany({
      where,
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    return roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      isActive: r.isActive,
      assignedUserCount: r._count.users,
      permissions: r.permissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module,
      })),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  async findById(id: string): Promise<RoleDetailResponseDto> {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: true },
        },
        users: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                email: true,
                fullName: true,
                isActive: true,
              },
            },
          },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    if (!role) {
      throw new NotFoundException(`Role with ID "${id}" not found.`);
    }

    return {
      id: role.id,
      name: role.name,
      description: role.description,
      isSystem: role.isSystem,
      isActive: role.isActive,
      assignedUserCount: role._count.users,
      permissions: role.permissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module,
      })),
      users: role.users.map((u) => ({
        id: u.user.id,
        username: u.user.username,
        email: u.user.email,
        fullName: u.user.fullName,
        isActive: u.user.isActive,
      })),
      createdAt: role.createdAt.toISOString(),
      updatedAt: role.updatedAt.toISOString(),
    };
  }

  async createRole(
    dto: CreateRoleDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<RoleResponseDto> {
    const normalizedName = dto.name.toUpperCase().trim();

    const existing = await this.prisma.role.findUnique({
      where: { name: normalizedName },
    });

    if (existing) {
      throw new ConflictException(`Role with name "${normalizedName}" already exists.`);
    }

    // Validate permission codes if supplied
    let permissionsToAssign: Array<{
      id: string;
      code: string;
      name: string;
      description: string | null;
      module: string;
    }> = [];
    if (dto.permissions && dto.permissions.length > 0) {
      permissionsToAssign = await this.resolvePermissions(dto.permissions);
    }

    const createdRole = await this.prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          name: normalizedName,
          description: dto.description?.trim(),
          isSystem: false,
          isActive: true,
        },
      });

      for (const perm of permissionsToAssign) {
        await tx.rolePermission.create({
          data: {
            roleId: role.id,
            permissionId: perm.id,
          },
        });
      }

      return tx.role.findUniqueOrThrow({
        where: { id: role.id },
        include: {
          permissions: {
            include: { permission: true },
          },
          _count: { select: { users: true } },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'ROLE_CREATED',
      status: 'SUCCESS',
      actorId,
      targetId: createdRole.id,
      targetType: 'ROLE',
      details: {
        roleName: createdRole.name,
        permissionsAssigned: permissionsToAssign.map((p) => p.code),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: createdRole.id,
      name: createdRole.name,
      description: createdRole.description,
      isSystem: createdRole.isSystem,
      isActive: createdRole.isActive,
      assignedUserCount: createdRole._count.users,
      permissions: createdRole.permissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module,
      })),
      createdAt: createdRole.createdAt.toISOString(),
      updatedAt: createdRole.updatedAt.toISOString(),
    };
  }

  async updateRole(
    id: string,
    dto: UpdateRoleDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<RoleResponseDto> {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: { select: { users: true } },
      },
    });

    if (!role) {
      throw new NotFoundException(`Role with ID "${id}" not found.`);
    }

    const data: { name?: string; description?: string } = {};

    if (dto.name && dto.name.toUpperCase().trim() !== role.name) {
      if (role.isSystem) {
        throw new BadRequestException(
          `System role "${role.name}" cannot be renamed. Default roles are protected invariants.`,
        );
      }

      const normalizedNewName = dto.name.toUpperCase().trim();
      const existing = await this.prisma.role.findUnique({
        where: { name: normalizedNewName },
      });

      if (existing && existing.id !== id) {
        throw new ConflictException(`Role with name "${normalizedNewName}" already exists.`);
      }

      data.name = normalizedNewName;
    }

    if (dto.description !== undefined) {
      data.description = dto.description.trim();
    }

    const updated = await this.prisma.role.update({
      where: { id },
      data,
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: { select: { users: true } },
      },
    });

    await this.auditService.logEvent({
      action: 'ROLE_UPDATED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'ROLE',
      details: {
        previousName: role.name,
        newName: updated.name,
        descriptionUpdated: dto.description !== undefined,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      isSystem: updated.isSystem,
      isActive: updated.isActive,
      assignedUserCount: updated._count.users,
      permissions: updated.permissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module,
      })),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async toggleRoleStatus(
    id: string,
    isActive: boolean,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<RoleResponseDto> {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: { select: { users: true } },
      },
    });

    if (!role) {
      throw new NotFoundException(`Role with ID "${id}" not found.`);
    }

    if (role.isSystem && !isActive) {
      throw new BadRequestException(
        `System role "${role.name}" cannot be deactivated. Default system roles must remain active.`,
      );
    }

    const updated = await this.prisma.role.update({
      where: { id },
      data: { isActive },
      include: {
        permissions: {
          include: { permission: true },
        },
        _count: { select: { users: true } },
      },
    });

    await this.auditService.logEvent({
      action: isActive ? 'ROLE_ACTIVATED' : 'ROLE_DEACTIVATED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'ROLE',
      details: { roleName: role.name, isActive },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      isSystem: updated.isSystem,
      isActive: updated.isActive,
      assignedUserCount: updated._count.users,
      permissions: updated.permissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module,
      })),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async assignPermissions(
    id: string,
    dto: AssignRolePermissionsDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<RoleResponseDto> {
    const role = await this.prisma.role.findUnique({
      where: { id },
    });

    if (!role) {
      throw new NotFoundException(`Role with ID "${id}" not found.`);
    }

    // Verify all permissions exist in database
    const permissionsInDb = await this.resolvePermissions(dto.permissions);

    const updated = await this.prisma.$transaction(async (tx) => {
      // Remove current role permissions
      await tx.rolePermission.deleteMany({
        where: { roleId: id },
      });

      // Insert new assignments
      for (const perm of permissionsInDb) {
        await tx.rolePermission.create({
          data: {
            roleId: id,
            permissionId: perm.id,
          },
        });
      }

      return tx.role.findUniqueOrThrow({
        where: { id },
        include: {
          permissions: {
            include: { permission: true },
          },
          _count: { select: { users: true } },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'ROLE_PERMISSIONS_ASSIGNED',
      status: 'SUCCESS',
      actorId,
      targetId: updated.id,
      targetType: 'ROLE',
      details: {
        roleName: updated.name,
        assignedPermissions: permissionsInDb.map((p) => p.code),
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      isSystem: updated.isSystem,
      isActive: updated.isActive,
      assignedUserCount: updated._count.users,
      permissions: updated.permissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        description: rp.permission.description,
        module: rp.permission.module,
      })),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async deleteRole(
    id: string,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string } = {},
  ): Promise<{ message: string }> {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true } },
      },
    });

    if (!role) {
      throw new NotFoundException(`Role with ID "${id}" not found.`);
    }

    if (role.isSystem) {
      throw new BadRequestException(
        `System role "${role.name}" cannot be deleted. Default system roles are protected invariants.`,
      );
    }

    if (role._count.users > 0) {
      throw new BadRequestException(
        `Cannot delete role "${role.name}" because it is currently assigned to ${role._count.users} user(s). Reassign these users first or deactivate the role.`,
      );
    }

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId: id } }),
      this.prisma.role.delete({ where: { id } }),
    ]);

    await this.auditService.logEvent({
      action: 'ROLE_DELETED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'ROLE',
      details: { roleName: role.name },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: `Role "${role.name}" has been successfully deleted.` };
  }

  async findAllPermissions(): Promise<PermissionResponseDto[]> {
    const permissions = await this.prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { code: 'asc' }],
    });

    return permissions.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      description: p.description,
      module: p.module,
    }));
  }

  private async resolvePermissions(
    codes: string[],
  ): Promise<
    Array<{
      id: string;
      code: string;
      name: string;
      description: string | null;
      module: string;
    }>
  > {
    const candidates = Array.from(
      new Set(
        codes.flatMap((c) => [
          c,
          c.replace(/\./g, ':'),
          c.replace(/:/g, '.'),
        ]),
      ),
    );

    const foundRecords = await this.prisma.permission.findMany({
      where: { code: { in: candidates } },
    });

    const matched: typeof foundRecords = [];
    const missing: string[] = [];

    for (const req of codes) {
      const normReq = req.replace(/[:_]/g, '.');
      const match = foundRecords.find(
        (p) =>
          p.code === req ||
          p.code.replace(/[:_]/g, '.') === normReq,
      );
      if (match) {
        if (!matched.some((m) => m.id === match.id)) {
          matched.push(match);
        }
      } else {
        missing.push(req);
      }
    }

    if (missing.length > 0) {
      throw new BadRequestException(
        `The following permission code(s) cannot be invented: ${missing.join(', ')}`,
      );
    }

    return matched;
  }
}
