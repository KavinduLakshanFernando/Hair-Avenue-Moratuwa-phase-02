import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export enum InvoiceStatusFilter {
  DRAFT = 'DRAFT',
  ISSUED = 'ISSUED',
  VOID = 'VOID',
}

export enum InvoicePaymentStatusFilter {
  UNPAID = 'UNPAID',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  PAID = 'PAID',
}

/** Matches salon-facing settlementTenderLabel on invoice list/detail. */
export enum InvoiceSettlementTenderFilter {
  CASH = 'Cash',
  CARD = 'Card',
  BANK_TRANSFER = 'Bank Transfer',
  MIX = 'Mix',
  VOUCHER = 'Voucher',
}

export class InvoiceFilterDto {
  @ApiPropertyOptional({ description: 'Page number for pagination (starts at 1)', default: 1 })
  @IsInt()
  @Min(1)
  @IsOptional()
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Number of records per page (max 100)', default: 20 })
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  @Type(() => Number)
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Free-text search matching invoice number (e.g. INV-00001) or customer name/phone',
  })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ enum: InvoiceStatusFilter, description: 'Filter by invoice lifecycle status' })
  @IsEnum(InvoiceStatusFilter)
  @IsOptional()
  status?: InvoiceStatusFilter;

  @ApiPropertyOptional({ enum: InvoicePaymentStatusFilter, description: 'Filter by settlement payment status' })
  @IsEnum(InvoicePaymentStatusFilter)
  @IsOptional()
  paymentStatus?: InvoicePaymentStatusFilter;

  @ApiPropertyOptional({ description: 'Filter by customer ID' })
  @IsUUID()
  @IsOptional()
  customerId?: string;

  @ApiPropertyOptional({ description: 'Filter by salon section ID contained in invoice lines' })
  @IsUUID()
  @IsOptional()
  sectionId?: string;

  @ApiPropertyOptional({ description: 'Filter by employee / stylist ID who performed service lines' })
  @IsUUID()
  @IsOptional()
  performerId?: string;

  @ApiPropertyOptional({ description: 'Filter by creation start date (ISO string)', example: '2026-11-01' })
  @IsString()
  @IsOptional()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Filter by creation end date (ISO string)', example: '2026-11-30' })
  @IsString()
  @IsOptional()
  endDate?: string;

  @ApiPropertyOptional({
    enum: InvoiceSettlementTenderFilter,
    description: 'Filter by settlement pay type (Cash, Card, Bank Transfer, Mix, Voucher)',
  })
  @IsEnum(InvoiceSettlementTenderFilter)
  @IsOptional()
  settlementTender?: InvoiceSettlementTenderFilter;
}

