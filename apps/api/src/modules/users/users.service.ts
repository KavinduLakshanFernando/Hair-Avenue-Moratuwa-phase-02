import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { PasswordService } from '@/modules/auth/services/password.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { TokenService } from '@/modules/auth/services/token.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { UserResponseDto, PaginatedUsersDto } from './dto/user-response.dto';
import { AdminResetPasswordDto } from './dto/reset-password.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly auditService: AuditService,
    private readonly tokenService: TokenService,
  ) {}

  async findAll(query: UserQueryDto): Promise<PaginatedUsersDto> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (query.search) {
      const s = query.search.toLowerCase().trim();
      where.OR = [
        { username: { contains: s, mode: 'insensitive' } },
        { email: { contains: s, mode: 'insensitive' } },
        { fullName: { contains: s, mode: 'insensitive' } },
      ];
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.role) {
      where.roles = {
        some: {
          role: { name: query.role.toUpperCase() },
        },
      };
    }

    const [items, total] = await Promise.all([
      this.prisma.userAccount.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          roles: {
            include: { role: true },
          },
        },
      }),
      this.prisma.userAccount.count({ where }),
    ]);

    return {
      items: items.map(this.toUserResponse),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findById(id: string): Promise<UserResponseDto> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id },
      include: {
        roles: {
          include: { role: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return this.toUserResponse(user);
  }

  async create(
    dto: CreateUserDto,
    actorId: string,
    actorRoles: string[],
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<UserResponseDto> {
    const normalizedUsername = dto.username.toLowerCase().trim();
    const normalizedEmail = dto.email.toLowerCase().trim();

    const existing = await this.prisma.userAccount.findFirst({
      where: {
        OR: [{ username: normalizedUsername }, { email: normalizedEmail }],
      },
    });

    if (existing) {
      if (existing.username === normalizedUsername) {
        throw new ConflictException(`Username "${dto.username}" is already taken.`);
      }
      throw new ConflictException(`Email "${dto.email}" is already registered.`);
    }

    const passwordStrength = this.passwordService.validatePasswordStrength(dto.password);
    if (!passwordStrength.isValid) {
      throw new BadRequestException(passwordStrength.message);
    }

    // Role verification
    const roleNamesToAssign = (dto.roles && dto.roles.length > 0) ? dto.roles : ['CASHIER'];

    if (roleNamesToAssign.includes('ADMIN') && !actorRoles.includes('ADMIN')) {
      throw new ForbiddenException('Only system administrators can create or assign the ADMIN role.');
    }

    const rolesInDb = await this.prisma.role.findMany({
      where: { name: { in: roleNamesToAssign } },
    });

    if (rolesInDb.length !== roleNamesToAssign.length) {
      const foundNames = rolesInDb.map((r) => r.name);
      const missing = roleNamesToAssign.filter((r) => !foundNames.includes(r));
      throw new BadRequestException(`Role(s) not found: ${missing.join(', ')}`);
    }

    // Optional Employee Master verification
    if (dto.employeeId) {
      const emp = await this.prisma.employee.findUnique({
        where: { id: dto.employeeId },
        include: { userAccount: true },
      });
      if (!emp) {
        throw new NotFoundException(`Employee record with ID ${dto.employeeId} not found.`);
      }
      if (emp.userAccount) {
        throw new ConflictException(`Employee ${emp.fullName} (${emp.employeeCode}) is already linked to user @${emp.userAccount.username}.`);
      }
    }

    const passwordHash = await this.passwordService.hash(dto.password);

    const createdUser = await this.prisma.$transaction(async (tx) => {
      const user = await tx.userAccount.create({
        data: {
          username: normalizedUsername,
          email: normalizedEmail,
          fullName: dto.fullName.trim(),
          passwordHash,
          employeeId: dto.employeeId || null,
          isActive: true,
          isPasswordChangeRequired: true,
          createdById: actorId,
        },
      });

      for (const role of rolesInDb) {
        await tx.userRole.create({
          data: {
            userId: user.id,
            roleId: role.id,
            assignedBy: actorId,
          },
        });
      }

      return tx.userAccount.findUniqueOrThrow({
        where: { id: user.id },
        include: {
          roles: {
            include: { role: true },
          },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'USER_CREATED',
      status: 'SUCCESS',
      actorId,
      targetId: createdUser.id,
      targetType: 'USER',
      details: {
        username: createdUser.username,
        email: createdUser.email,
        roles: roleNamesToAssign,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toUserResponse(createdUser);
  }

  async update(
    id: string,
    dto: UpdateUserDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<UserResponseDto> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id },
      include: {
        roles: {
          include: { role: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const dataToUpdate: Record<string, unknown> = {
      updatedById: actorId,
    };

    if (dto.email) {
      const normalizedEmail = dto.email.toLowerCase().trim();
      if (normalizedEmail !== user.email) {
        const existingEmail = await this.prisma.userAccount.findUnique({
          where: { email: normalizedEmail },
        });
        if (existingEmail && existingEmail.id !== id) {
          throw new ConflictException(`Email "${dto.email}" is already in use by another account.`);
        }
        dataToUpdate.email = normalizedEmail;
      }
    }

    if (dto.fullName) {
      dataToUpdate.fullName = dto.fullName.trim();
    }

    const updated = await this.prisma.userAccount.update({
      where: { id },
      data: dataToUpdate,
      include: {
        roles: {
          include: { role: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'USER_UPDATED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'USER',
      details: dataToUpdate,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toUserResponse(updated);
  }

  async toggleStatus(
    id: string,
    isActive: boolean,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<UserResponseDto> {
    if (id === actorId) {
      throw new BadRequestException('You cannot modify your own account active status.');
    }

    const user = await this.prisma.userAccount.findUnique({
      where: { id },
      include: {
        roles: {
          include: { role: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    // Protect last active administrator from being deactivated
    const hasAdminRole = user.roles.some((r) => r.role.name === 'ADMIN');
    if (!isActive && hasAdminRole) {
      const activeAdminCount = await this.prisma.userRole.count({
        where: {
          role: { name: 'ADMIN' },
          user: { isActive: true },
        },
      });

      if (activeAdminCount <= 1) {
        throw new BadRequestException('Cannot deactivate the last active administrator account in the system.');
      }
    }

    const updated = await this.prisma.userAccount.update({
      where: { id },
      data: { isActive, updatedById: actorId },
      include: {
        roles: {
          include: { role: true },
        },
      },
    });

    // If deactivated, immediately revoke all existing sessions
    if (!isActive) {
      await this.tokenService.revokeAllUserSessions(id);
    }

    await this.auditService.logEvent({
      action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'USER',
      details: { previousStatus: user.isActive, newStatus: isActive },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toUserResponse(updated);
  }

  async assignRoles(
    id: string,
    newRoleNames: string[],
    actorId: string,
    actorRoles: string[],
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<UserResponseDto> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id },
      include: {
        roles: {
          include: { role: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    // Disallow self-modification of roles to prevent privilege escalation or self-lockout
    if (id === actorId) {
      throw new ForbiddenException('Users cannot modify their own role assignments.');
    }

    if (newRoleNames.includes('ADMIN') && !actorRoles.includes('ADMIN')) {
      throw new ForbiddenException('Only system administrators can assign the ADMIN role.');
    }

    // Check if target user currently has ADMIN and new list removes it
    const currentlyAdmin = user.roles.some((r) => r.role.name === 'ADMIN');
    const willRemainAdmin = newRoleNames.includes('ADMIN');

    if (currentlyAdmin && !willRemainAdmin) {
      const activeAdminCount = await this.prisma.userRole.count({
        where: {
          role: { name: 'ADMIN' },
          user: { isActive: true },
        },
      });

      if (activeAdminCount <= 1) {
        throw new BadRequestException('Cannot remove the ADMIN role from the last active administrator.');
      }
    }

    const rolesInDb = await this.prisma.role.findMany({
      where: { name: { in: newRoleNames } },
    });

    if (rolesInDb.length !== newRoleNames.length) {
      const foundNames = rolesInDb.map((r) => r.name);
      const missing = newRoleNames.filter((r) => !foundNames.includes(r));
      throw new BadRequestException(`Role(s) not found: ${missing.join(', ')}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // Remove previous roles
      await tx.userRole.deleteMany({
        where: { userId: id },
      });

      // Insert new roles
      for (const role of rolesInDb) {
        await tx.userRole.create({
          data: {
            userId: id,
            roleId: role.id,
            assignedBy: actorId,
          },
        });
      }

      return tx.userAccount.findUniqueOrThrow({
        where: { id },
        include: {
          roles: {
            include: { role: true },
          },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'USER_ROLES_ASSIGNED',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'USER',
      details: { roles: newRoleNames },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.toUserResponse(updated);
  }

  async adminResetPassword(
    id: string,
    dto: AdminResetPasswordDto,
    actorId: string,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<{ message: string }> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const strength = this.passwordService.validatePasswordStrength(dto.newPassword);
    if (!strength.isValid) {
      throw new BadRequestException(strength.message);
    }

    const passwordHash = await this.passwordService.hash(dto.newPassword);

    await this.prisma.$transaction([
      this.prisma.userAccount.update({
        where: { id },
        data: { passwordHash, isPasswordChangeRequired: true, updatedById: actorId },
      }),
      // Revoke all existing sessions for the target user
      this.prisma.refreshSession.updateMany({
        where: { userId: id, isRevoked: false },
        data: { isRevoked: true },
      }),
    ]);

    await this.auditService.logEvent({
      action: 'ADMIN_PASSWORD_RESET',
      status: 'SUCCESS',
      actorId,
      targetId: id,
      targetType: 'USER',
      details: { note: 'Administrative reset performed, all sessions revoked' },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: 'Password has been reset successfully. Existing user sessions were revoked.' };
  }

  private toUserResponse(user: {
    id: string;
    username: string;
    email: string;
    fullName: string;
    isActive: boolean;
    isPasswordChangeRequired: boolean;
    employeeId: string | null;
    createdAt: Date;
    updatedAt: Date;
    roles: Array<{ role: { name: string } }>;
  }): UserResponseDto {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      isPasswordChangeRequired: user.isPasswordChangeRequired,
      employeeId: user.employeeId,
      roles: user.roles.map((r) => r.role.name),
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}

