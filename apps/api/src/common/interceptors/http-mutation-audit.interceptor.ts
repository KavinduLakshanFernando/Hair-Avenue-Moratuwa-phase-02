import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { AuditService } from '@/modules/auth/services/audit.service';
import { IS_PUBLIC_KEY } from '@/common/decorators/public.decorator';
import { SKIP_MUTATION_AUDIT_KEY } from '@/common/decorators/skip-mutation-audit.decorator';
import type { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const PATH_SKIP_PREFIXES = ['/health', '/api/docs', '/docs'];

export function normalizeAuditPath(rawUrl: string): string {
  const pathOnly = rawUrl.split('?')[0] ?? rawUrl;
  const withoutPrefix = pathOnly.replace(/^\/api\/v1/i, '') || '/';
  return withoutPrefix.replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi,
    ':id',
  );
}

export function buildMutationAuditAction(method: string, normalizedPath: string): string {
  const segments = normalizedPath
    .split('/')
    .filter(Boolean)
    .map((s) => s.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase());
  const suffix = segments.length > 0 ? `_${segments.join('_')}` : '';
  return `API_${method.toUpperCase()}${suffix}`;
}

@Injectable()
export class HttpMutationAuditInterceptor implements NestInterceptor {
  constructor(
    private readonly auditService: AuditService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_MUTATION_AUDIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) {
      return next.handle();
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const http = context.switchToHttp();
    const request = http.getRequest<{
      method?: string;
      originalUrl?: string;
      url?: string;
      user?: CurrentUserDto;
      ip?: string;
      headers?: Record<string, string | string[] | undefined>;
      params?: Record<string, string>;
    }>();

    const method = (request.method ?? 'GET').toUpperCase();
    if (!MUTATING_METHODS.has(method)) {
      return next.handle();
    }

    const rawPath = request.originalUrl ?? request.url ?? '';
    if (PATH_SKIP_PREFIXES.some((p) => rawPath.startsWith(p))) {
      return next.handle();
    }

    if (isPublic) {
      return next.handle();
    }

    const user = request.user;
    const normalizedPath = normalizeAuditPath(rawPath);
    const action = buildMutationAuditAction(method, normalizedPath);
    const targetId = request.params?.id;

    const log = (status: 'SUCCESS' | 'FAILURE', errorMessage?: string) => {
      void this.auditService.logEvent({
        action,
        status,
        actorId: user?.id,
        actorUsername: user?.username,
        targetId,
        targetType: 'HTTP_API',
        details: {
          method,
          path: normalizedPath,
          ...(errorMessage ? { error: errorMessage } : {}),
        },
        ipAddress: request.ip,
        userAgent:
          typeof request.headers?.['user-agent'] === 'string'
            ? request.headers['user-agent']
            : undefined,
      });
    };

    return next.handle().pipe(
      tap(() => log('SUCCESS')),
      catchError((err: Error) => {
        log('FAILURE', err?.message || 'Request failed');
        return throwError(() => err);
      }),
    );
  }
}