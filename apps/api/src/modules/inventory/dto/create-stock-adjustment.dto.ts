import {
  IsUUID,
  IsNotEmpty,
  IsInt,
  Min,
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum StockAdjustmentDirection {
  INCREASE = 'INCREASE',
  DECREASE = 'DECREASE',
}

export class CreateStockAdjustmentDto {
  @ApiProperty({
    description: 'Product UUID to adjust inventory for',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @ApiProperty({
    description: 'Adjustment direction (INCREASE or DECREASE)',
    enum: StockAdjustmentDirection,
    example: StockAdjustmentDirection.DECREASE,
  })
  @IsEnum(StockAdjustmentDirection)
  type!: StockAdjustmentDirection;

  @ApiProperty({
    description: 'Positive quantity to adjust by',
    example: 3,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity!: number;

  @ApiProperty({
    description: 'Mandatory justification reason for the stock adjustment',
    example: 'Damaged bottles dropped during shelf restocking',
    minLength: 5,
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    description: 'Optional internal audit memo or notes',
    example: 'Logged by stock keeper with manager approval',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Client-generated idempotency key',
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  idempotencyKey?: string;
}

export class ReconcileStockCountDto {
  @ApiProperty({
    description: 'Product UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @ApiProperty({
    description: 'Authoritative counted physical units on shelf (>= 0)',
    example: 38,
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Type(() => Number)
  physicalCount!: number;

  @ApiProperty({
    description: 'Mandatory reconciliation audit reason',
    example: 'End of month physical count verification',
    minLength: 5,
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    description: 'Optional notes',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Client-generated idempotency key',
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  idempotencyKey?: string;
}
