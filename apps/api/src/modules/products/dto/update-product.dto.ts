import {
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsUUID,
  IsNumber,
  Min,
  IsInt,
  IsBoolean,
  Matches,
  IsEnum,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { ProductTypeDto } from './product-type.enum';

export class UpdateProductDto {
  @ApiPropertyOptional({
    description: 'Updated product SKU (only permitted if no transactions exist)',
    example: 'SHAM-001-REV',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(50)
  @Matches(/^[A-Za-z0-9-_.]+$/, {
    message: 'SKU may only contain letters, numbers, hyphens, dots, and underscores',
  })
  sku?: string;

  @ApiPropertyOptional({
    description: 'Updated retail product barcode',
    example: '8901234567890',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsOptional()
  @MaxLength(60)
  barcode?: string;

  @ApiPropertyOptional({
    description: 'Updated product name',
    example: "L'Oréal Expert Absolut Repair Shampoo 300ml",
  })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({
    description: 'Product category UUID',
  })
  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @ApiPropertyOptional({
    description: 'Brand or manufacturer name',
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
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsOptional()
  @MaxLength(120)
  variantName?: string | null;

  @ApiPropertyOptional({
    description: 'Product description',
  })
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Unit of measure',
  })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  unitOfMeasure?: string;

  @ApiPropertyOptional({
    description: 'Cost price in LKR',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  costPrice?: number;

  @ApiPropertyOptional({
    description: 'Minimum stock reorder threshold',
  })
  @IsInt()
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  minStockLevel?: number;

  @ApiPropertyOptional({
    description: 'Active status',
  })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({ enum: ProductTypeDto })
  @IsEnum(ProductTypeDto)
  @IsOptional()
  productType?: ProductTypeDto;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(30)
  colorCode?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isColorShade?: boolean;
}

export class UpdateProductPriceDto {
  @ApiProperty({
    description: 'New authoritative selling price in LKR',
    example: 4800.0,
    minimum: 0.01,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Type(() => Number)
  sellingPrice!: number;

  @ApiProperty({
    description: 'Mandatory justification / authorization reason for price change',
    example: 'Supplier price increase effective Q4',
    minLength: 5,
  })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;
}

export class ToggleProductStatusDto {
  @ApiProperty({
    description: 'Target active status',
    example: false,
  })
  @IsBoolean()
  isActive!: boolean;
}
