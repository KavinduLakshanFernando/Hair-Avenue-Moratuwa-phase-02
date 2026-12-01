import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

export class ServiceCategoryQueryDto {
  @ApiPropertyOptional({
    description: 'Filter categories by Section UUID',
    example: 's1234567-89ab-cdef-0123-456789abcdef',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4', { message: 'Section ID must be a valid UUID' })
  sectionId?: string;

  @ApiPropertyOptional({
    description: 'Filter categories by active status',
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
    description: 'Search categories by name',
    example: 'Hair',
  })
  @IsOptional()
  @IsString()
  search?: string;
}

