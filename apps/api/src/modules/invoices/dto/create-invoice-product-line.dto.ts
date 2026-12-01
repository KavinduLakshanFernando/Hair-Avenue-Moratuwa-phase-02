import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';

export class CreateInvoiceProductLineDto {
  @ApiPropertyOptional({
    description: 'Retail product SKU id (legacy quantity lines)',
    example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  @IsUUID()
  @IsOptional()
  productId?: string;

  @ApiPropertyOptional({
    description: 'Serialized retail unit id from barcode scan (quantity must be 1)',
  })
  @IsUUID()
  @IsOptional()
  retailInventoryUnitId?: string;

  @ApiPropertyOptional({ description: 'Quantity sold (legacy SKU only)', example: 1, default: 1 })
  @IsInt()
  @Min(1)
  @IsOptional()
  quantity?: number;

  @ApiPropertyOptional({
    description: 'Optional unit price override (defaults to active selling price)',
    example: 1500,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPrice?: number;
}