import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class PosMixedTenderCashPortionDto {
  @ApiProperty({ example: 1000 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiPropertyOptional({ description: 'Physical cash tendered by customer' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cashTendered?: number;
}

export class PosMixedTenderCardPortionDto {
  @ApiProperty({ example: 500 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiProperty()
  @IsUUID()
  cardTerminalId!: string;

  @ApiProperty({ example: 'TXN-89410' })
  @IsString()
  @MaxLength(120)
  terminalTxnRef!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  cardAuthCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4)
  cardLast4?: string;
}

export class PosMixedTenderBankPortionDto {
  @ApiProperty({ example: 500 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiProperty()
  @IsUUID()
  bankAccountId!: string;

  @ApiProperty({ example: 'BT-20261118-001' })
  @IsString()
  @MaxLength(120)
  transferRef!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  transferDate?: string;

  @ApiPropertyOptional({
    description: 'Confirm bank portion at POS counter (same as initiateBankTransfer.counterConfirmAtPos)',
  })
  @IsOptional()
  counterConfirmAtPos?: boolean;
}

export class PosMixedTenderVoucherPortionDto {
  @ApiProperty({ example: 10000 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiProperty({ example: '0001', description: '4+ digit unique numeric voucher code' })
  @IsString()
  @MaxLength(32)
  voucherCode!: string;

  @ApiPropertyOptional({ description: 'Customer ID for verification if required' })
  @IsOptional()
  @IsUUID()
  customerId?: string;
}
export class SettlePosMixedTenderDto {
  @ApiProperty()
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ description: 'Idempotency key for the full mixed settlement attempt' })
  @IsString()
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiPropertyOptional({ type: PosMixedTenderCashPortionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PosMixedTenderCashPortionDto)
  cash?: PosMixedTenderCashPortionDto;

  @ApiPropertyOptional({ type: PosMixedTenderCardPortionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PosMixedTenderCardPortionDto)
  card?: PosMixedTenderCardPortionDto;

  @ApiPropertyOptional({ type: PosMixedTenderBankPortionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PosMixedTenderBankPortionDto)
  bankTransfer?: PosMixedTenderBankPortionDto;

  @ApiPropertyOptional({ type: PosMixedTenderVoucherPortionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PosMixedTenderVoucherPortionDto)
  voucher?: PosMixedTenderVoucherPortionDto;

  @ApiPropertyOptional({
    description: 'Multiple vouchers to redeem on this invoice',
    type: [PosMixedTenderVoucherPortionDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PosMixedTenderVoucherPortionDto)
  vouchers?: PosMixedTenderVoucherPortionDto[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}