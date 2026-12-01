import { ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class AppointmentFilterDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Kamal',
    description: 'Search by customer name, phone number, or appointment number',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    enum: AppointmentStatus,
    nullable: true,
    description: 'Filter by appointment lifecycle status',
  })
  @IsOptional()
  @IsEnum(AppointmentStatus)
  status?: AppointmentStatus;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Filter by salon business section UUID',
  })
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Filter by performing hairdresser UUID',
  })
  @IsOptional()
  @IsUUID()
  performerId?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Filter by customer UUID',
  })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '2026-11-01',
    description: 'Start of date range filter (YYYY-MM-DD or ISO 8601)',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '2026-11-30',
    description: 'End of date range filter (YYYY-MM-DD or ISO 8601)',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 1,
    default: 1,
    description: 'Pagination page number',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 20,
    default: 20,
    description: 'Number of records per page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

