import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsOptional,
  IsUUID,
  IsNumber,
  Min,
  IsInt,
  Matches,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductTypeDto } from './product-type.enum';

export class CreateProductDto {
  @ApiProperty({
    description: 'Unique Stock Keeping Unit (SKU) identifier',
    example: 'SHAM-001',
    minLength: 2,
    maxLength: 50,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(50)
  @Matches(/^[A-Za-z0-9-_.]+$/, {
    message: 'SKU may only contain letters, numbers, hyphens, dots, and underscores',
  })
  sku!: string;

  @ApiPropertyOptional({
    description: 'Primary retail product barcode for scanner lookup',
    example: '8901234567890',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsOptional()
  @MaxLength(60)
  barcode?: string;

  @ApiProperty({
    description: 'Display name of the retail product',
    example: "L'Oréal Expert Absolut Repair Shampoo 250ml",
    minLength: 2,
    maxLength: 150,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @ApiProperty({
    description: 'Product category UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  categoryId!: string;

  @ApiPropertyOptional({
    description: 'Brand or manufacturer name',
    example: "L'Oréal Professionnel",
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  brand?: string;

  @ApiPropertyOptional({ description: 'Retail brand master UUID for structured barcodes' })
  @IsUUID()
  @IsOptional()
  brandId?: string;

  @ApiPropertyOptional({ description: 'Sellable variant label (shade, size)' })
  @IsString()
  @IsOptional()
  @MaxLength(120)
  variantName?: string;

  @ApiPropertyOptional({
    description: 'Detailed product description and directions for use',
    example: 'Deep restructuring shampoo for damaged hair',
  })
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Unit of measure (e.g. BOTTLE, PIECE, ML, TUBE, PACK)',
    example: 'BOTTLE',
  })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  unitOfMeasure?: string;

  @ApiProperty({
    description: 'Authoritative retail selling price in LKR (decimal-safe)',
    example: 4500.0,
    minimum: 0.01,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Type(() => Number)
  sellingPrice!: number;

  @ApiPropertyOptional({
    description: 'Unit cost price in LKR where available',
    example: 3200.0,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  costPrice?: number;

  @ApiPropertyOptional({
    description: 'Minimum stock / reorder alert threshold',
    example: 5,
    minimum: 0,
    default: 5,
  })
  @IsInt()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  minStockLevel?: number;

  @ApiPropertyOptional({
    description: 'RETAIL = sellable merchandise; SALON_USE = back-bar consumption only',
    enum: ProductTypeDto,
    default: ProductTypeDto.RETAIL,
  })
  @IsEnum(ProductTypeDto)
  @IsOptional()
  productType?: ProductTypeDto;

  @ApiPropertyOptional({ description: 'Hair color shade identifier when applicable' })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  colorCode?: string;

  @ApiPropertyOptional({ description: 'Whether this SKU represents a salon color shade' })
  @IsBoolean()
  @IsOptional()
  isColorShade?: boolean;
}
