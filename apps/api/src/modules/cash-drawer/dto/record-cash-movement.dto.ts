import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, MaxLength, MinLength } from 'class-validator';
import { CashDrawerMovementType } from '@prisma/client';

export class RecordCashMovementDto {
  @ApiProperty({
    description: 'Type of cash movement: CASH_IN (+effect), CASH_OUT (-effect), or CASH_DROP (-effect to safe)',
    enum: CashDrawerMovementType,
    example: CashDrawerMovementType.CASH_IN,
  })
  @IsEnum(CashDrawerMovementType, {
    message: 'Movement type must be CASH_IN, CASH_OUT, or CASH_DROP',
  })
  @IsNotEmpty()
  type!: CashDrawerMovementType;

  @ApiProperty({
    description: 'Positive monetary amount (LKR). Backend automatically derives signed effect.',
    example: 1500,
    minimum: 0.01,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive({ message: 'Movement amount must be greater than zero' })
  amount!: number;

  @ApiProperty({
    description: 'Mandatory operational reason or justification for this cash movement',
    example: 'Midday cash drop transferred to salon safe',
    minLength: 3,
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3, { message: 'Reason must be at least 3 characters long' })
  @MaxLength(255, { message: 'Reason cannot exceed 255 characters' })
  reason!: string;

  @ApiPropertyOptional({
    description: 'Optional document or voucher reference number',
    example: 'VOUCHER-2026-088',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;

  @ApiPropertyOptional({
    description: 'Client-generated idempotency key to prevent duplicate movements on retry',
    example: 'idem-movement-983141',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}

