import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InventoryType, OpeningStockEntryStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateOpeningStockEntryDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiPropertyOptional({ enum: InventoryType, default: InventoryType.RETAIL })
  @IsOptional()
  @IsEnum(InventoryType)
  inventoryType?: InventoryType;

  @ApiProperty({ minimum: 1, maximum: 5000 })
  @IsInt()
  @Min(1)
  @Max(5000)
  @Type(() => Number)
  quantity!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Type(() => Number)
  unitCost?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  batchCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @ApiPropertyOptional({ default: 'MAIN' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  openingDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class ConfirmOpeningStockEntryDto {
  @ApiProperty({ minLength: 5 })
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

export class OpeningStockEntryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  entryNumber!: string;

  @ApiProperty()
  productId!: string;

  @ApiPropertyOptional()
  product?: { id: string; sku: string; name: string; sellingPrice: number };

  @ApiProperty({ enum: OpeningStockEntryStatus })
  status!: OpeningStockEntryStatus;

  @ApiProperty({ enum: InventoryType, default: InventoryType.RETAIL })
  inventoryType!: InventoryType;

  @ApiProperty()
  quantity!: number;

  @ApiPropertyOptional()
  unitCost?: number | null;

  @ApiPropertyOptional()
  batchCode?: string | null;

  @ApiPropertyOptional()
  expiryDate?: string | null;

  @ApiProperty()
  branchId!: string;

  @ApiProperty()
  openingDate!: string;

  @ApiPropertyOptional()
  notes?: string | null;

  @ApiPropertyOptional()
  movementId?: string | null;

  @ApiPropertyOptional()
  unitCount?: number;

  @ApiPropertyOptional({ type: 'array' })
  units?: Array<{ id: string; unitCode: string; unitBarcode: string; unitSequence?: number; lifecycle: string }>;

  @ApiPropertyOptional()
  confirmedAt?: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class PaginatedOpeningStockEntriesDto {
  @ApiProperty({ type: [OpeningStockEntryResponseDto] })
  items!: OpeningStockEntryResponseDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;
}