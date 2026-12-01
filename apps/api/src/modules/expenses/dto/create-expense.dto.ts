import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ExpensePaymentMethod } from '@prisma/client';

export class CreateExpenseDto {
  @ApiProperty({ example: '6321a9a9-cd51-4b4d-bb8f-22d30098c065', description: 'Category ID' })
  @IsUUID()
  @IsNotEmpty()
  categoryId!: string;

  @ApiProperty({ example: 'Tea and refreshments for salon staff & clients', description: 'Expense description' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  description!: string;

  @ApiProperty({ example: 1250.0, description: 'Expense amount in LKR' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Min(1)
  @Type(() => Number)
  amount!: number;

  @ApiPropertyOptional({
    enum: ExpensePaymentMethod,
    default: ExpensePaymentMethod.CASH,
    description: 'Payment method: CASH, CARD, or BANK_TRANSFER',
  })
  @IsEnum(ExpensePaymentMethod)
  @IsOptional()
  paymentMethod?: ExpensePaymentMethod = ExpensePaymentMethod.CASH;

  @ApiPropertyOptional({ example: 'UUID-of-section', description: 'Optional section allocation' })
  @IsUUID()
  @IsOptional()
  sectionId?: string;

  @ApiPropertyOptional({ example: 'REC-98214', description: 'Optional bill or receipt reference number' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  receiptReference?: string;

  @ApiPropertyOptional({ example: '2026-11-26T10:00:00.000Z', description: 'Expense date (defaults to now)' })
  @IsOptional()
  @IsString()
  expenseDate?: string;

  @ApiPropertyOptional({ example: 'Approved by salon manager for tea & sugar' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  notes?: string;
}
