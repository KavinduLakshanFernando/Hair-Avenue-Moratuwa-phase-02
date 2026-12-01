import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';

export interface RecordAuditEventParams {
  action: string;
  status: 'SUCCESS' | 'FAILURE';
  actorId?: string;
  actorUsername?: string;
  targetId?: string;
  targetType?: 'USER' | 'ROLE' | 'SESSION' | 'EMPLOYEE' | 'EMPLOYEE_DESIGNATION' | string;
  details?: Record<string, unknown> | string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async logEvent(params: RecordAuditEventParams): Promise<void> {
    try {
      let sanitizedDetails: string | undefined;

      if (typeof params.details === 'object' && params.details !== null) {
        const sanitized = this.sanitize(params.details);
        sanitizedDetails = JSON.stringify(sanitized);
      } else if (typeof params.details === 'string') {
        sanitizedDetails = params.details;
      }

      await this.prisma.securityAuditEvent.create({
        data: {
          action: params.action,
          status: params.status,
          actorId: params.actorId,
          actorUsername: params.actorUsername,
          targetId: params.targetId,
          targetType: params.targetType,
          details: sanitizedDetails,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
        },
      });
    } catch (error) {
      this.logger.error('Failed to persist security audit event:', error);
    }
  }

  private sanitize(value: unknown): unknown {
    if (value === null || value === undefined) return value;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return value;
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.sanitize(item));
    }
    if (typeof value === 'object') {
      const sanitizedObj: Record<string, unknown> = {};
      const sensitiveKeys = [
        'password',
        'passwordhash',
        'token',
        'refreshtoken',
        'pin',
        'secret',
        'authorization',
        'cookie',
      ];
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (sensitiveKeys.some((s) => k.toLowerCase().includes(s))) {
          sanitizedObj[k] = '[REDACTED]';
        } else {
          sanitizedObj[k] = this.sanitize(v);
        }
      }
      return sanitizedObj;
    }
    return value;
  }
}
