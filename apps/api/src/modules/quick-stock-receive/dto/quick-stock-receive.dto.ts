import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuickStockReceiveStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateQuickReceiveDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  receivedDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class ConfirmQuickReceiveDto {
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

export class QuickReceiveResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  receiveNumber!: string;

  @ApiProperty()
  productId!: string;

  @ApiProperty({ enum: QuickStockReceiveStatus })
  status!: QuickStockReceiveStatus;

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
  receivedDate!: string;

  @ApiPropertyOptional()
  movementId?: string | null;

  @ApiPropertyOptional()
  unitCount?: number;

  @ApiPropertyOptional()
  notes?: string | null;

  @ApiPropertyOptional()
  product?: {
    id: string;
    sku: string;
    name: string;
    sellingPrice: number;
    categoryName?: string | null;
    brandName?: string | null;
    variantName?: string | null;
  };

  @ApiPropertyOptional()
  units?: Array<{
    id: string;
    unitCode: string;
    unitBarcode: string;
    unitSequence?: number;
    lifecycle: string;
    sellingPrice?: number;
    productName?: string;
  }>;

  @ApiPropertyOptional()
  postedAt?: string | null;

  @ApiProperty()
  createdAt!: string;
}