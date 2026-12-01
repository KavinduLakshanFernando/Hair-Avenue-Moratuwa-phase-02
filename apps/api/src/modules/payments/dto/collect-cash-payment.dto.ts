import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty, IsNumber, Min, IsOptional, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CollectCashPaymentDto {
  @ApiProperty({ description: 'ID of the issued invoice being settled', example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  @IsUUID('4')
  @IsNotEmpty()
  invoiceId!: string;

  @ApiProperty({ description: 'Authoritative payment amount in LKR to apply towards invoice', example: 2500.0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiPropertyOptional({ description: 'Gross cash amount tendered by customer (if greater than applied amount)', example: 3000.0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  cashTendered?: number;

  @ApiPropertyOptional({ description: 'Optional cashier settlement notes', example: 'Customer paid with 5000 note' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;

  @ApiPropertyOptional({ description: 'Client-supplied idempotency key to prevent double posting', example: 'pos_cash_1710000000_inv1' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}

