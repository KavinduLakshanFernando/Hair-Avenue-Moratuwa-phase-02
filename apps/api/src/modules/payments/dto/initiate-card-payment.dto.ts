import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty, IsNumber, Min, IsOptional, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class InitiateCardPaymentDto {
  @ApiProperty({ description: 'ID of the issued invoice being settled', example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  @IsUUID('4')
  @IsNotEmpty()
  invoiceId!: string;

  @ApiProperty({ description: 'Payment amount in LKR to charge on physical terminal', example: 5000.0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiProperty({ description: 'ID of the section-assigned physical card terminal', example: 'c1d2e3f4-g5h6-7i8j-9k0l-1m2n3o4p5q6r' })
  @IsUUID('4')
  @IsNotEmpty()
  cardTerminalId!: string;

  @ApiPropertyOptional({ description: 'Optional operator notes', example: 'Commercial Bank POS terminal' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;

  @ApiPropertyOptional({ description: 'Client-supplied idempotency key', example: 'pos_card_init_1710000000_inv1' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}

