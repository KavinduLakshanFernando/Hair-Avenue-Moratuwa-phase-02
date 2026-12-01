import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateServiceCategoryDto {
  @ApiProperty({
    description: 'UUID of the business section this category belongs to',
    example: 's1234567-89ab-cdef-0123-456789abcdef',
  })
  @IsString()
  @IsNotEmpty({ message: 'Section ID is required' })
  @IsUUID('4', { message: 'Section ID must be a valid UUID' })
  sectionId!: string;

  @ApiProperty({
    description: 'Unique category title within the business section',
    example: 'Hair Cuts & Styling',
  })
  @IsString()
  @IsNotEmpty({ message: 'Category name is required' })
  @MinLength(2, { message: 'Category name must be at least 2 characters long' })
  @MaxLength(100, { message: 'Category name cannot exceed 100 characters' })
  name!: string;

  @ApiPropertyOptional({
    description: 'Description of the service category',
    example: 'All basic and advanced haircutting, trimming, and heat styling services',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Description cannot exceed 255 characters' })
  description?: string;
}

export class UpdateServiceCategoryDto {
  @ApiPropertyOptional({
    description: 'Updated category title',
    example: 'Hair Cuts & Texturizing',
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Category name must be at least 2 characters long' })
  @MaxLength(100, { message: 'Category name cannot exceed 100 characters' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated description',
    example: 'Haircuts, shaping, and texturizing services',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Description cannot exceed 255 characters' })
  description?: string;
}

export class ToggleCategoryStatusDto {
  @ApiProperty({
    description: 'Active status for this service category',
    example: true,
  })
  @IsBoolean({ message: 'isActive must be a boolean' })
  isActive!: boolean;
}
