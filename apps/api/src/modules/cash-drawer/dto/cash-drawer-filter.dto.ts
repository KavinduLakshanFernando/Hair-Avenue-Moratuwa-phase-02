import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { CashDrawerSessionStatus } from '@prisma/client';

export class CashDrawerFilterDto {
  @ApiPropertyOptional({
    description: 'Page number for pagination',
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    description: 'Number of sessions per page',
    default: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @ApiPropertyOptional({
    description: 'Filter sessions by lifecycle status: OPEN or CLOSED',
    enum: CashDrawerSessionStatus,
  })
  @IsOptional()
  @IsEnum(CashDrawerSessionStatus)
  status?: CashDrawerSessionStatus;

  @ApiPropertyOptional({
    description: 'Filter sessions opened or closed by a specific UserAccount ID',
  })
  @IsOptional()
  @IsString()
  cashierId?: string;

  @ApiPropertyOptional({
    description: 'Start of date filter range (ISO 8601 date string)',
    example: '2026-11-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End of date filter range (ISO 8601 date string)',
    example: '2026-11-30',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

