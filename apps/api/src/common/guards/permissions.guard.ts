import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  PERMISSIONS_KEY,
  REQUIRE_ANY_PERMISSIONS_KEY,
} from '@/common/decorators/require-permissions.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    const anyOfPermissions = this.reflector.getAllAndOverride<string[]>(
      REQUIRE_ANY_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    const hasRequiredList =
      requiredPermissions && requiredPermissions.length > 0;
    const hasAnyList = anyOfPermissions && anyOfPermissions.length > 0;

    if (!hasRequiredList && !hasAnyList) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as CurrentUserDto | undefined;

    if (!user || !user.permissions) {
      throw new ForbiddenException('Access denied: no permissions granted');
    }

    // ADMIN role bypasses permission checks
    if (user.roles && user.roles.includes('ADMIN')) {
      return true;
    }

    const normalize = (code: string) => code.replace(/[:_]/g, '.');
    const userPerms = user.permissions.map(normalize);

    if (hasRequiredList) {
      const hasAllPermissions = requiredPermissions.every((perm) =>
        userPerms.includes(normalize(perm)),
      );

      if (!hasAllPermissions) {
        throw new ForbiddenException(
          `Access denied: required permission(s) missing: ${requiredPermissions.join(', ')}`,
        );
      }
    }

    if (hasAnyList) {
      const hasOnePermission = anyOfPermissions.some((perm) =>
        userPerms.includes(normalize(perm)),
      );

      if (!hasOnePermission) {
        throw new ForbiddenException(
          `Access denied: requires one of: ${anyOfPermissions.join(', ')}`,
        );
      }
    }

    return true;
  }
}

