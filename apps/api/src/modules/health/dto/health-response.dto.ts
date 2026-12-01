import { ApiProperty } from '@nestjs/swagger';

export class DatabaseHealthDto {
  @ApiProperty({ description: 'Database connectivity status', example: 'UP' })
  status!: 'UP' | 'DOWN';

  @ApiProperty({ description: 'Latency in milliseconds', example: 5 })
  latencyMs?: number;

  @ApiProperty({ description: 'Optional message or error details', example: 'Connected to PostgreSQL' })
  message?: string;
}

export class HealthResponseDto {
  @ApiProperty({ description: 'Overall system status', example: 'OK' })
  status!: 'OK' | 'ERROR';

  @ApiProperty({ description: 'System service identifier', example: 'Hair Avenue API' })
  service!: string;

  @ApiProperty({ description: 'Application environment', example: 'development' })
  environment!: string;

  @ApiProperty({ description: 'System uptime in seconds', example: 120.5 })
  uptime!: number;

  @ApiProperty({ description: 'ISO timestamp of health check', example: '2026-11-05T12:00:00.000Z' })
  timestamp!: string;

  @ApiProperty({ description: 'PostgreSQL database health status', type: () => DatabaseHealthDto })
  database!: DatabaseHealthDto;
}

