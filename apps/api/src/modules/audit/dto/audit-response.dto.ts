import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class AuditQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ description: 'Filter by action code, e.g. LOGIN_SUCCESS' })
  @IsOptional()
  @IsString()
  action?: string;
}

export class AuditEventResponseDto {
  @ApiProperty({ example: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'LOGIN_SUCCESS' })
  action!: string;

  @ApiProperty({ example: 'SUCCESS' })
  status!: string;

  @ApiProperty({ example: 'admin', nullable: true })
  actorUsername!: string | null;

  @ApiProperty({ example: null, nullable: true })
  targetId!: string | null;

  @ApiProperty({ example: 'USER', nullable: true })
  targetType!: string | null;

  @ApiProperty({ example: '{"roles":["ADMIN"]}', nullable: true })
  details!: string | null;

  @ApiProperty({ example: '127.0.0.1', nullable: true })
  ipAddress!: string | null;

  @ApiProperty({ example: '2026-11-05T12:00:00.000Z' })
  createdAt!: string;
}

export class PaginatedAuditEventsDto {
  @ApiProperty({ type: [AuditEventResponseDto] })
  items!: AuditEventResponseDto[];

  @ApiProperty({ example: 50 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;
}

