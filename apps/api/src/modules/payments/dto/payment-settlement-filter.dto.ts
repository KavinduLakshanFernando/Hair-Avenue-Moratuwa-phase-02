import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';
export enum PaymentDatePresetFilter {
  TODAY = 'TODAY',
  YESTERDAY = 'YESTERDAY',
  THIS_WEEK = 'THIS_WEEK',
  THIS_MONTH = 'THIS_MONTH',
  CUSTOM = 'CUSTOM',
}

export enum PaymentSettlementStatusFilter {
  COMPLETED = 'COMPLETED',
  PENDING = 'PENDING',
  FAILED = 'FAILED',
  REJECTED = 'REJECTED',
  REFUNDED = 'REFUNDED',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
}

export enum PaymentSettlementSortField {
  CREATED_AT = 'createdAt',
  PAYMENT_NUMBER = 'paymentNumber',
  AMOUNT = 'amount',
}

export enum SortDirection {
  ASC = 'asc',
  DESC = 'desc',
}

export class PaymentSettlementFilterDto {
  @ApiPropertyOptional({ default: 1 })
  @IsInt()
  @Min(1)
  @IsOptional()
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  @Type(() => Number)
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Search payment number, invoice number, bank/card reference, or customer name/phone',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: PaymentSettlementStatusFilter })
  @IsOptional()
  @IsEnum(PaymentSettlementStatusFilter)
  status?: PaymentSettlementStatusFilter;

  @ApiPropertyOptional({ enum: PaymentMethod, description: 'Filter by individual payment allocation method' })
  @IsOptional()
  @IsEnum(PaymentMethod)
  method?: PaymentMethod;

  @ApiPropertyOptional({
    description:
      'When true, only payments on invoices with two or more distinct tender methods (mixed tender invoices)',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  mixedOnly?: boolean;

  @ApiPropertyOptional({ description: 'Salon section attributed on the payment record' })
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @ApiPropertyOptional({ description: 'Cashier / payment creator user ID' })
  @IsOptional()
  @IsUUID()
  cashierId?: string;

  @ApiPropertyOptional({ description: 'Destination card terminal ID' })
  @IsOptional()
  @IsUUID()
  cardTerminalId?: string;

  @ApiPropertyOptional({ description: 'Destination bank account ID' })
  @IsOptional()
  @IsUUID()
  bankAccountId?: string;

  @ApiPropertyOptional({ description: 'Filter by customer ID' })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({ enum: PaymentDatePresetFilter })
  @IsOptional()
  @IsEnum(PaymentDatePresetFilter)
  datePreset?: PaymentDatePresetFilter;

  @ApiPropertyOptional({ description: 'Custom range start (ISO), used when datePreset is CUSTOM' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Custom range end (ISO), used when datePreset is CUSTOM' })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({ enum: PaymentSettlementSortField, default: PaymentSettlementSortField.CREATED_AT })
  @IsOptional()
  @IsEnum(PaymentSettlementSortField)
  sortBy?: PaymentSettlementSortField = PaymentSettlementSortField.CREATED_AT;

  @ApiPropertyOptional({ enum: SortDirection, default: SortDirection.DESC })
  @IsOptional()
  @IsEnum(SortDirection)
  sortDir?: SortDirection = SortDirection.DESC;
}