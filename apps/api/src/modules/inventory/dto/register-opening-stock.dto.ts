import {
  IsUUID,
  IsNotEmpty,
  IsInt,
  Min,
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterOpeningStockDto {
  @ApiProperty({
    description: 'Product UUID to initialize opening stock for',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @ApiProperty({
    description: 'Initial physical quantity on hand (non-negative)',
    example: 35,
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Type(() => Number)
  quantity!: number;

  @ApiPropertyOptional({
    description: 'Optional initial unit cost in LKR',
    example: 2800.0,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  unitCost?: number;

  @ApiProperty({
    description: 'Mandatory justification or initial-stock audit reference',
    example: 'Initial salon inventory take at system launch',
    minLength: 5,
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    description: 'Client-generated idempotency key to prevent duplicate creation on retry',
    example: 'opening_stock_prod_123_456',
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  idempotencyKey?: string;
}
