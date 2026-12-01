import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RetailStockMigrationStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';
import { ProductSerializationMode } from '@prisma/client';

export class MigrationEligibilityDto {
  @ApiProperty()
  productId!: string;

  @ApiProperty()
  sku!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  currentStock!: number;

  @ApiProperty()
  movementCount!: number;

  @ApiProperty()
  unitCount!: number;

  @ApiProperty({ enum: ProductSerializationMode })
  serializationMode!: ProductSerializationMode;

  @ApiPropertyOptional()
  suggestedCost?: number | null;

  @ApiProperty()
  costUncertain!: boolean;

  @ApiProperty()
  eligible!: boolean;

  @ApiProperty({ type: [String] })
  warnings!: string[];
}

export class CreateMigrationPreviewDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  physicalCount!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Type(() => Number)
  costSnapshot?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class ConfirmMigrationDto {
  @ApiProperty({ minLength: 10 })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}

export class MigrationBatchResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  batchNumber!: string;

  @ApiProperty()
  productId!: string;

  @ApiProperty({ enum: RetailStockMigrationStatus })
  status!: RetailStockMigrationStatus;

  @ApiProperty()
  legacySystemStock!: number;

  @ApiProperty()
  physicalCount!: number;

  @ApiProperty()
  resolvedQuantity!: number;

  @ApiPropertyOptional()
  costSnapshot?: number | null;

  @ApiProperty()
  movementCountAtRun!: number;

  @ApiPropertyOptional()
  notes?: string | null;

  @ApiPropertyOptional()
  confirmedAt?: string | null;

  @ApiProperty()
  createdAt!: string;
}