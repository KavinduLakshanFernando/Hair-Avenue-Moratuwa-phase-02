import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateServiceDto {
  @ApiProperty({
    description: 'Unique service code identifier',
    example: 'SRV-GENT-001',
  })
  @IsString()
  @IsNotEmpty({ message: 'Service code is required' })
  @MinLength(2, { message: 'Service code must be at least 2 characters long' })
  @MaxLength(30, { message: 'Service code cannot exceed 30 characters' })
  @Matches(/^[A-Z0-9_-]+$/i, {
    message: 'Service code must contain only alphanumeric characters, dashes, and underscores',
  })
  serviceCode!: string;

  @ApiProperty({
    description: 'Display name of the service',
    example: 'Executive Haircut & Wash',
  })
  @IsString()
  @IsNotEmpty({ message: 'Service name is required' })
  @MinLength(2, { message: 'Service name must be at least 2 characters long' })
  @MaxLength(100, { message: 'Service name cannot exceed 100 characters' })
  name!: string;

  @ApiPropertyOptional({
    description: 'Optional description of the service and treatment steps',
    example: 'Includes consultation, hair wash, precision cut, and blow dry styling',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Description cannot exceed 500 characters' })
  description?: string;

  @ApiProperty({
    description: 'Base service price (LKR)',
    example: 2500.0,
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Price must be a valid monetary decimal with at most 2 decimal places' })
  @Min(0, { message: 'Service price must be a non-negative amount' })
  price!: number;

  @ApiPropertyOptional({
    description: 'Estimated service duration in minutes',
    example: 45,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Duration must be an integer number of minutes' })
  @Min(1, { message: 'Duration must be at least 1 minute' })
  durationMinutes?: number;

  @ApiPropertyOptional({
    description: 'Public URL to service thumbnail/image on DigitalOcean Spaces',
    example: 'https://dartcodes.data.sgp1.digitaloceanspaces.com/hair_avanue/services/srv1.jpg',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiProperty({
    description: 'UUID of the service category this service belongs to',
    example: 'c1234567-89ab-cdef-0123-456789abcdef',
  })
  @IsString()
  @IsNotEmpty({ message: 'Category ID is required' })
  @IsUUID('4', { message: 'Category ID must be a valid UUID' })
  categoryId!: string;

  @ApiProperty({
    description: 'UUID of the business section (must match category section)',
    example: 's1234567-89ab-cdef-0123-456789abcdef',
  })
  @IsString()
  @IsNotEmpty({ message: 'Section ID is required' })
  @IsUUID('4', { message: 'Section ID must be a valid UUID' })
  sectionId!: string;
}

export class UpdateServiceDto {
  @ApiPropertyOptional({
    description: 'Updated display name of the service',
    example: 'VIP Haircut & Styling',
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Service name must be at least 2 characters long' })
  @MaxLength(100, { message: 'Service name cannot exceed 100 characters' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated description',
    example: 'Premium haircut with hot towel treatment',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Description cannot exceed 500 characters' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Updated estimated duration in minutes',
    example: 60,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Duration must be an integer number of minutes' })
  @Min(1, { message: 'Duration must be at least 1 minute' })
  durationMinutes?: number;

  @ApiPropertyOptional({
    description: 'Updated public URL to service thumbnail/image',
    example: 'https://dartcodes.data.sgp1.digitaloceanspaces.com/hair_avanue/services/srv1.jpg',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({
    description: 'Updated service category UUID',
    example: 'c1234567-89ab-cdef-0123-456789abcdef',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4', { message: 'Category ID must be a valid UUID' })
  categoryId?: string;
}

export class UpdateServicePriceDto {
  @ApiProperty({
    description: 'New service base price (LKR)',
    example: 3000.0,
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Price must be a valid monetary decimal with at most 2 decimal places' })
  @Min(0, { message: 'Service price must be a non-negative amount' })
  price!: number;

  @ApiPropertyOptional({
    description: 'Operational reason for price revision (recorded in audit trail)',
    example: 'Annual pricing adjustment approved by management',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Reason cannot exceed 255 characters' })
  reason?: string;
}

export class ToggleServiceStatusDto {
  @ApiProperty({
    description: 'Active status of the service',
    example: true,
  })
  @IsBoolean({ message: 'isActive must be a boolean' })
  isActive!: boolean;

  @ApiPropertyOptional({
    description: 'Reason for status transition',
    example: 'Temporarily discontinued for the season',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
