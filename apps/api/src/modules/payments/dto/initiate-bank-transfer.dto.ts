import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class InitiateBankTransferDto {
  @ApiProperty({ description: 'ID of the issued invoice to be settled', example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  @IsUUID()
  @IsNotEmpty()
  invoiceId!: string;

  @ApiProperty({ description: 'Transfer amount in LKR to apply towards the invoice', example: 5000.0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount!: number;

  @ApiProperty({ description: 'Destination BankAccount ID assigned to the invoice section', example: 'b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e' })
  @IsUUID()
  @IsNotEmpty()
  bankAccountId!: string;

  @ApiProperty({ description: 'Bank transaction reference or deposit slip number provided by customer', example: 'TXN-COM-20261106-9988' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(64)
  transferRef!: string;

  @ApiPropertyOptional({ description: 'Customer transfer date/time if recorded from bank slip', example: '2026-11-06T10:30:00.000Z' })
  @IsOptional()
  @IsString()
  transferDate?: string;

  @ApiPropertyOptional({ description: 'Optional cashier notes regarding the transfer', example: 'Customer transferred via Commercial Bank online app' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;

  @ApiPropertyOptional({ description: 'Client-generated idempotency key' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @ApiPropertyOptional({
    description:
      'When true from POS checkout, record transfer as CONFIRMED immediately (cashier attests reference at counter). Manager queue approval remains available for non-POS entries.',
  })
  @IsOptional()
  @IsBoolean()
  counterConfirmAtPos?: boolean;
}

