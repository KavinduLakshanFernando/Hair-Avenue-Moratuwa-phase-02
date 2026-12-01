import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RetailUnitLifecycle } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class RetailUnitHistoryItemDto {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional({ enum: RetailUnitLifecycle })
  fromLifecycle?: RetailUnitLifecycle | null;

  @ApiProperty({ enum: RetailUnitLifecycle })
  toLifecycle!: RetailUnitLifecycle;

  @ApiProperty()
  reason!: string;

  @ApiProperty()
  actorName!: string;

  @ApiProperty()
  createdAt!: string;
}

export class RetailUnitResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'HA-RU-00000001' })
  unitCode!: string;

  @ApiProperty({ example: '0001-0001-0001-000001' })
  unitBarcode!: string;

  @ApiPropertyOptional({ example: 1 })
  unitSequence?: number;

  @ApiPropertyOptional({ example: 'STRUCTURED' })
  barcodeFormat?: string;

  @ApiProperty()
  productId!: string;

  @ApiPropertyOptional({ example: "L'Oréal Absolut Repair Shampoo" })
  productName?: string;

  @ApiPropertyOptional({ example: 'SHAM-001' })
  productSku?: string;

  @ApiPropertyOptional({ example: 4500.0 })
  sellingPrice?: number;

  @ApiPropertyOptional({ example: '250ml' })
  variantName?: string | null;

  @ApiPropertyOptional({ example: 'Hair Shampoos' })
  categoryName?: string | null;

  @ApiPropertyOptional({ example: 1 })
  categoryCode?: number | null;

  @ApiPropertyOptional({ example: "L'Oréal" })
  brandName?: string | null;

  @ApiPropertyOptional({ example: 1 })
  brandCode?: number | null;

  @ApiPropertyOptional({ example: 'OPENING_STOCK' })
  sourceType?: string;

  @ApiPropertyOptional({ example: 'OSK-00001' })
  sourceReference?: string | null;

  @ApiProperty({ enum: RetailUnitLifecycle })
  lifecycle!: RetailUnitLifecycle;

  @ApiPropertyOptional()
  verifiedAt?: string | null;

  @ApiPropertyOptional()
  verifiedByName?: string | null;

  @ApiPropertyOptional()
  purchaseCostSnapshot?: number | null;

  @ApiPropertyOptional()
  expiryDate?: string | null;

  @ApiPropertyOptional()
  batchCode?: string | null;

  @ApiPropertyOptional({ type: [RetailUnitHistoryItemDto] })
  history?: RetailUnitHistoryItemDto[];

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class MintRetailUnitsDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty({ minimum: 1, maximum: 500 })
  @IsInt()
  @Min(1)
  @Max(500)
  @Type(() => Number)
  quantity!: number;

  @ApiPropertyOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  unitCost?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(40)
  batchCode?: string;

  @ApiProperty({ minLength: 5, maxLength: 500 })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}

export class TransitionRetailUnitDto {
  @ApiProperty({ enum: RetailUnitLifecycle })
  @IsEnum(RetailUnitLifecycle)
  toLifecycle!: RetailUnitLifecycle;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class ProductUnitStockMetricsDto {
  @ApiProperty()
  productId!: string;

  @ApiProperty({ description: 'Units in physical custody' })
  physicalOnHand!: number;

  @ApiProperty({ description: 'Verified sellable units' })
  availableStock!: number;

  @ApiProperty()
  reservedStock!: number;

  @ApiProperty()
  unverifiedStock!: number;

  @ApiProperty()
  quarantinedStock!: number;

  @ApiProperty({ description: 'Product.currentStock cache after reconcile' })
  currentStockCache!: number;

  @ApiProperty()
  usesSerializedUnits!: boolean;
}

export class MintRetailUnitsResponseDto {
  @ApiProperty({ type: [RetailUnitResponseDto] })
  units!: RetailUnitResponseDto[];

  @ApiProperty({ type: ProductUnitStockMetricsDto })
  metrics!: ProductUnitStockMetricsDto;
}