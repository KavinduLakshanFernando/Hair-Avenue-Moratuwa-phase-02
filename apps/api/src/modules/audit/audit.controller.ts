import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PrismaService } from '@/database/prisma.service';
import { AuditQueryDto, PaginatedAuditEventsDto } from './dto/audit-response.dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';

@ApiTags('Security Audit')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('security-events')
  @RequirePermissions('audit.read')
  @ApiOperation({
    summary: 'View security audit events',
    description: 'Retrieve logged security events (logins, logouts, role assignments, password changes).',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated audit trail',
    type: PaginatedAuditEventsDto,
  })
  async getSecurityEvents(@Query() query: AuditQueryDto): Promise<PaginatedAuditEventsDto> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.action) {
      where.action = query.action.toUpperCase();
    }

    const [items, total] = await Promise.all([
      this.prisma.securityAuditEvent.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.securityAuditEvent.count({ where }),
    ]);

    return {
      items: items.map((e) => ({
        id: e.id,
        action: e.action,
        status: e.status,
        actorUsername: e.actorUsername,
        targetId: e.targetId,
        targetType: e.targetType,
        details: e.details,
        ipAddress: e.ipAddress,
        createdAt: e.createdAt.toISOString(),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}

