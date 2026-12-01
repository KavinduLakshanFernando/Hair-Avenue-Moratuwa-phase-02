import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { AuditService } from './audit.service';
import { LoginDto } from '../dto/login.dto';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { AuthResponseDto } from '../dto/auth-response.dto';
import { CurrentUserDto } from '../dto/current-user.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly auditService: AuditService,
  ) {}

  async login(
    dto: LoginDto,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthResponseDto> {
    const normalizedIdentifier = dto.username.toLowerCase().trim();

    const user = await this.prisma.userAccount.findFirst({
      where: {
        OR: [
          { username: normalizedIdentifier },
          { email: normalizedIdentifier },
        ],
      },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      await this.auditService.logEvent({
        action: 'LOGIN_FAILED',
        status: 'FAILURE',
        actorUsername: dto.username,
        details: { reason: 'User not found' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      // Generic message to prevent username enumeration
      throw new UnauthorizedException('Invalid username or password');
    }

    if (!user.isActive) {
      await this.auditService.logEvent({
        action: 'LOGIN_BLOCKED_INACTIVE',
        status: 'FAILURE',
        actorId: user.id,
        actorUsername: user.username,
        details: { reason: 'Account deactivated' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Account is deactivated. Please contact an administrator.');
    }

    const isPasswordValid = await this.passwordService.verify(
      user.passwordHash,
      dto.password,
    );

    if (!isPasswordValid) {
      await this.auditService.logEvent({
        action: 'LOGIN_FAILED',
        status: 'FAILURE',
        actorId: user.id,
        actorUsername: user.username,
        details: { reason: 'Invalid password' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Invalid username or password');
    }

    const roleNames = user.roles.map((r) => r.role.name);
    const permissionCodes = Array.from(
      new Set(
        user.roles.flatMap((r) =>
          r.role.permissions.map((rp) => rp.permission.code),
        ),
      ),
    );

    const currentUser: CurrentUserDto = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      isPasswordChangeRequired: user.isPasswordChangeRequired,
      roles: roleNames,
      permissions: permissionCodes,
    };

    const accessToken = await this.tokenService.signAccessToken({
      sub: user.id,
      username: user.username,
      email: user.email,
      roles: roleNames,
      permissions: permissionCodes,
    });

    const { refreshToken } = await this.tokenService.createRefreshSession({
      userId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.auditService.logEvent({
      action: 'LOGIN_SUCCESS',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      details: { roles: roleNames },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: '15m',
      user: currentUser,
    };
  }

  async refresh(
    rawRefreshToken: string,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthResponseDto> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const rotated = await this.tokenService.rotateRefreshToken({
      rawToken: rawRefreshToken,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const user = await this.prisma.userAccount.findUnique({
      where: { id: rotated.userId },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account invalid or deactivated');
    }

    const roleNames = user.roles.map((r) => r.role.name);
    const permissionCodes = Array.from(
      new Set(
        user.roles.flatMap((r) =>
          r.role.permissions.map((rp) => rp.permission.code),
        ),
      ),
    );

    const currentUser: CurrentUserDto = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      isPasswordChangeRequired: user.isPasswordChangeRequired,
      roles: roleNames,
      permissions: permissionCodes,
    };

    const accessToken = await this.tokenService.signAccessToken({
      sub: user.id,
      username: user.username,
      email: user.email,
      roles: roleNames,
      permissions: permissionCodes,
    });

    await this.auditService.logEvent({
      action: 'TOKEN_REFRESH_SUCCESS',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      accessToken,
      refreshToken: rotated.newRefreshToken,
      expiresIn: '15m',
      user: currentUser,
    };
  }

  async logout(
    rawRefreshToken: string | undefined,
    userId: string,
  ): Promise<{ message: string }> {
    if (rawRefreshToken) {
      await this.tokenService.revokeSession(rawRefreshToken);
    }
    await this.auditService.logEvent({
      action: 'LOGOUT',
      status: 'SUCCESS',
      actorId: userId,
    });
    return { message: 'Logged out successfully' };
  }

  async logoutAll(userId: string): Promise<{ message: string }> {
    await this.tokenService.revokeAllUserSessions(userId);
    await this.auditService.logEvent({
      action: 'LOGOUT_ALL_SESSIONS',
      status: 'SUCCESS',
      actorId: userId,
    });
    return { message: 'All active sessions have been terminated' };
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<{ message: string }> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isCurrentValid = await this.passwordService.verify(
      user.passwordHash,
      dto.currentPassword,
    );

    if (!isCurrentValid) {
      await this.auditService.logEvent({
        action: 'PASSWORD_CHANGE_FAILED',
        status: 'FAILURE',
        actorId: userId,
        actorUsername: user.username,
        details: { reason: 'Incorrect current password' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new BadRequestException('Current password does not match.');
    }

    const strength = this.passwordService.validatePasswordStrength(dto.newPassword);
    if (!strength.isValid) {
      throw new BadRequestException(strength.message);
    }

    const newHash = await this.passwordService.hash(dto.newPassword);

    await this.prisma.$transaction([
      this.prisma.userAccount.update({
        where: { id: userId },
        data: { passwordHash: newHash, isPasswordChangeRequired: false },
      }),
      // Invalidate all existing sessions after password change
      this.prisma.refreshSession.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      }),
    ]);

    await this.auditService.logEvent({
      action: 'PASSWORD_CHANGE_SUCCESS',
      status: 'SUCCESS',
      actorId: userId,
      actorUsername: user.username,
      details: { note: 'Existing sessions revoked' },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: 'Password changed successfully. Please log in with your new password.' };
  }

  async getProfile(userId: string): Promise<CurrentUserDto> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id: userId },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account invalid or deactivated');
    }

    const roleNames = user.roles.map((r) => r.role.name);
    const permissionCodes = Array.from(
      new Set(
        user.roles.flatMap((r) =>
          r.role.permissions.map((rp) => rp.permission.code),
        ),
      ),
    );

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      isActive: user.isActive,
      isPasswordChangeRequired: user.isPasswordChangeRequired,
      roles: roleNames,
      permissions: permissionCodes,
    };
  }
}

