import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class ServiceQueryDto {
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
    description: 'Free-text search across service code and service name',
    example: 'Haircut',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter services by Section UUID',
    example: 's1234567-89ab-cdef-0123-456789abcdef',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4', { message: 'Section ID must be a valid UUID' })
  sectionId?: string;

  @ApiPropertyOptional({
    description: 'Filter services by Service Category UUID',
    example: 'c1234567-89ab-cdef-0123-456789abcdef',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4', { message: 'Category ID must be a valid UUID' })
  categoryId?: string;

  @ApiPropertyOptional({
    description: 'Filter services by active status',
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
}

