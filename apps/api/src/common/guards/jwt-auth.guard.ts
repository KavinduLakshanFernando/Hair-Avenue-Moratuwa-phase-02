import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from '@/common/decorators/public.decorator';
import { ALLOW_PENDING_PASSWORD_KEY } from '@/common/decorators/allow-pending-password-change.decorator';
import { TokenService } from '@/modules/auth/services/token.service';
import { PrismaService } from '@/database/prisma.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenService: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('Authentication token missing');
    }

    const payload = await this.tokenService.verifyAccessToken(token);

    // Verify current user existence and active status in DB to prevent stale token access
    const user = await this.prisma.userAccount.findUnique({
      where: { id: payload.sub },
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
      throw new UnauthorizedException('User account is invalid or deactivated');
    }

    // Backend-enforced mandatory first-login password change
    if (user.isPasswordChangeRequired) {
      const allowPending = this.reflector.getAllAndOverride<boolean>(
        ALLOW_PENDING_PASSWORD_KEY,
        [context.getHandler(), context.getClass()],
      );

      if (!allowPending) {
        throw new ForbiddenException(
          'Password change required. You must change your temporary password before accessing system resources.',
        );
      }
    }

    // Filter active roles only (inactive roles do not confer permissions)
    const activeRoles = user.roles.filter((r) => r.role.isActive);
    const roleNames = activeRoles.map((r) => r.role.name);
    const permissionCodes = Array.from(
      new Set(
        activeRoles.flatMap((r) =>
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

    // Attach validated user to request
    (request as unknown as { user: CurrentUserDto }).user = currentUser;

    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
