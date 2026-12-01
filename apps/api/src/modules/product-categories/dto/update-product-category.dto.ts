import { IsString, IsOptional, MinLength, MaxLength, IsBoolean, ValidateIf } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProductCategoryDto {
  @ApiPropertyOptional({
    description: 'Updated name of the product category',
    example: 'Hair Shampoos & Cleansers',
    minLength: 2,
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated description of the category',
    example: 'Cleansing and clarifying shampoos',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({
    description: 'Active status of the product category',
    example: true,
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class ToggleProductCategoryStatusDto {
  @ApiPropertyOptional({
    description: 'New active status',
    example: false,
  })
  @IsBoolean()
  isActive!: boolean;
}
