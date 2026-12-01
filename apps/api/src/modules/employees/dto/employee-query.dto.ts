import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsOptional, IsInt, Min, Max, IsString, IsBoolean, IsIn } from 'class-validator';
import { VALID_SECTIONS } from './create-employee.dto';

export class EmployeeQueryDto {
  @ApiPropertyOptional({
    description: 'Current page number',
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Page size limit',
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Free-text search across employee code, full name, phone number, and email',
    example: 'Kamal',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by designation UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  designationId?: string;

  @ApiPropertyOptional({
    description: 'Filter by active/inactive employment status',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Filter employees assigned to a specific business section',
    example: 'GENTS',
    enum: VALID_SECTIONS,
  })
  @IsOptional()
  @IsString()
  @IsIn(VALID_SECTIONS, {
    message: 'Section must be one of: GENTS, LADIES, WEDDINGS, RETAIL',
  })
  section?: string;

  @ApiPropertyOptional({
    description: 'Filter employees with incomplete profiles (missing phone, designation, or section assignments)',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  incompleteOnly?: boolean;

  @ApiPropertyOptional({
    description:
      'Include aggregated issued-invoice sales totals per employee (performer on invoice lines)',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'false' || value === false) return false;
    if (value === 'true' || value === true) return true;
    return true;
  })
  @IsBoolean()
  includePerformanceStats?: boolean = true;

  @ApiPropertyOptional({
    description: 'When set with performance stats, only count lines on invoices issued on/after this date (ISO)',
    example: '2026-11-01',
  })
  @IsOptional()
  @IsString()
  performanceStartDate?: string;

  @ApiPropertyOptional({
    description: 'When set with performance stats, only count lines on invoices issued on/before this date (ISO)',
    example: '2026-11-30',
  })
  @IsOptional()
  @IsString()
  performanceEndDate?: string;
}

