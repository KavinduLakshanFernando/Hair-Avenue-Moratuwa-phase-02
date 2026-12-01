import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SupplierInvoiceStatus } from '@prisma/client';

export class CreateSupplierInvoiceDto {
  @ApiProperty({ description: 'Supplier UUID' })
  @IsUUID()
  supplierId!: string;

  @ApiProperty({ example: 'INV-LOR-2026-9821', description: 'Vendor supplier bill / invoice number' })
  @IsString()
  @MaxLength(100)
  invoiceNumber!: string;

  @ApiProperty({ example: '2026-11-20', description: 'Date on vendor invoice (YYYY-MM-DD)' })
  @IsDateString()
  invoiceDate!: string;

  @ApiPropertyOptional({ example: '2026-12-20', description: 'Due date for settlement (defaults to invoiceDate + supplier credit days)' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiProperty({ example: 45000.5, description: 'Total payable invoice amount in LKR' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Type(() => Number)
  totalAmount!: number;

  @ApiPropertyOptional({ example: 'Received 100 bottles of Serie Expert Shampoo' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CancelSupplierInvoiceDto {
  @ApiProperty({ example: 'Billed in error; duplicate physical invoice from vendor' })
  @IsString()
  cancellationReason!: string;
}

export class SupplierInvoiceQueryDto {
  @ApiPropertyOptional({ description: 'Filter by Supplier UUID' })
  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @ApiPropertyOptional({ enum: SupplierInvoiceStatus })
  @IsOptional()
  @IsEnum(SupplierInvoiceStatus)
  status?: SupplierInvoiceStatus;

  @ApiPropertyOptional({ description: 'Search by vendor invoice number or reference code' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter from invoice date' })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({ description: 'Filter to invoice date' })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiPropertyOptional({ description: 'Filter only overdue invoices', example: true })
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  overdueOnly?: boolean;
}

export class InvoiceAllocationItemResponseDto {
  @ApiProperty({ example: 'a7b3c210-...' })
  id!: string;

  @ApiProperty({ example: 'SPAY-00001' })
  paymentCode!: string;

  @ApiProperty({ example: '2026-11-25T12:00:00.000Z' })
  paymentDate!: string;

  @ApiProperty({ example: 'BANK_TRANSFER' })
  paymentMethod!: string;

  @ApiProperty({ example: 25000 })
  allocatedAmount!: number;
}

export class SupplierInvoiceResponseDto {
  @ApiProperty({ example: 'c1d2e3f4-...' })
  id!: string;

  @ApiProperty({ example: 'b8d4f400-...' })
  supplierId!: string;

  @ApiProperty({ example: 'SUP-00001' })
  supplierCode!: string;

  @ApiProperty({ example: 'L’Oréal Professional Sri Lanka' })
  supplierName!: string;

  @ApiProperty({ example: 'INV-LOR-2026-9821' })
  invoiceNumber!: string;

  @ApiProperty({ example: 'SINV-00001' })
  referenceCode!: string;

  @ApiProperty({ example: '2026-11-20' })
  invoiceDate!: string;

  @ApiProperty({ example: '2026-12-20' })
  dueDate!: string;

  @ApiProperty({ example: 50000 })
  totalAmount!: number;

  @ApiProperty({ example: 20000 })
  paidAmount!: number;

  @ApiProperty({ example: 30000 })
  outstandingAmount!: number;

  @ApiProperty({ enum: SupplierInvoiceStatus, example: SupplierInvoiceStatus.PARTIALLY_PAID })
  status!: SupplierInvoiceStatus;

  @ApiProperty({ example: false })
  isOverdue!: boolean;

  @ApiProperty({ example: 0, description: 'Days overdue (0 if not overdue)' })
  daysOverdue!: number;

  @ApiPropertyOptional({ example: 'Delivery batch A' })
  notes?: string | null;

  @ApiPropertyOptional({ example: 'Duplicate entry' })
  cancellationReason?: string | null;

  @ApiPropertyOptional({ example: '2026-11-25T14:00:00.000Z' })
  cancelledAt?: string | null;

  @ApiProperty({ type: [InvoiceAllocationItemResponseDto] })
  allocations!: InvoiceAllocationItemResponseDto[];

  @ApiProperty({ example: '2026-11-25T10:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-25T10:00:00.000Z' })
  updatedAt!: string;
}

export class AgingBucketSummaryDto {
  @ApiProperty({ example: 120000 })
  currentAmount!: number; // Not yet due

  @ApiProperty({ example: 45000 })
  days1To30Amount!: number; // 1-30 days overdue

  @ApiProperty({ example: 30000 })
  days31To60Amount!: number; // 31-60 days overdue

  @ApiProperty({ example: 15000 })
  days60PlusAmount!: number; // 60+ days overdue

  @ApiProperty({ example: 90000 })
  totalOverdueAmount!: number;

  @ApiProperty({ example: 210000 })
  totalOutstandingAmount!: number;
}

export class SupplierAgingBreakdownDto {
  @ApiProperty({ example: 'b8d4f400-...' })
  supplierId!: string;

  @ApiProperty({ example: 'SUP-00001' })
  supplierCode!: string;

  @ApiProperty({ example: 'L’Oréal Professional' })
  supplierName!: string;

  @ApiProperty({ example: 30 })
  creditPeriodDays!: number;

  @ApiProperty()
  aging!: AgingBucketSummaryDto;
}

export class SupplierApAgingReportDto {
  @ApiProperty()
  grandTotal!: AgingBucketSummaryDto;

  @ApiProperty({ type: [SupplierAgingBreakdownDto] })
  suppliers!: SupplierAgingBreakdownDto[];
}
