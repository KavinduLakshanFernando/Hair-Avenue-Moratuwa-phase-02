import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/database/prisma.service';
import { HealthResponseDto, DatabaseHealthDto } from './dto/health-response.dto';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async checkHealth(): Promise<HealthResponseDto> {
    const dbHealth = await this.checkDatabaseHealth();
    const env = this.configService.get<string>('NODE_ENV', 'development');

    const overallStatus = dbHealth.status === 'UP' ? 'OK' : 'ERROR';

    return {
      status: overallStatus,
      service: 'Hair Avenue Salon Management API',
      environment: env,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      database: dbHealth,
    };
  }

  private async checkDatabaseHealth(): Promise<DatabaseHealthDto> {
    const startTime = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const latencyMs = Date.now() - startTime;
      return {
        status: 'UP',
        latencyMs,
        message: 'Connected to PostgreSQL database',
      };
    } catch (error) {
      this.logger.error('Database health check failed:', error);
      return {
        status: 'DOWN',
        latencyMs: Date.now() - startTime,
        message: error instanceof Error ? error.message : 'Database check failed',
      };
    }
  }
}

