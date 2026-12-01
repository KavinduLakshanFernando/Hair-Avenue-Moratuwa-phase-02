import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InvoiceLineResponseDto } from './invoice-line-response.dto';
import { InvoiceProductLineResponseDto } from './invoice-product-line-response.dto';
import { InvoiceVoucherRedemptionDto } from './invoice-voucher-redemption.dto';

export class PrintablePaymentBreakdownLineDto {
  @ApiProperty({ enum: ['CASH', 'CARD', 'BANK_TRANSFER'] })
  method!: string;

  @ApiProperty({ example: '1000.00' })
  amount!: string;

  @ApiProperty({ enum: ['PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED', 'REJECTED'] })
  status!: string;

  @ApiProperty({ example: 'Cash — Confirmed' })
  label!: string;

  @ApiPropertyOptional({ example: 'PENDING_APPROVAL' })
  approvalStatus?: string | null;

  @ApiPropertyOptional({ example: '2026-11-18T10:30:00.000Z' })
  approvedAt?: string | null;

  @ApiPropertyOptional({ example: 'Manager Name' })
  approvedByName?: string | null;
}

export class PrintableSalonHeaderDto {
  @ApiProperty({ example: 'HAIR AVENUE' })
  salonName!: string;

  @ApiProperty({ example: 'NO 521, RAWATAWATTA, MORATUWA' })
  address!: string;

  @ApiProperty({ example: '0710339000' })
  phone!: string;

  @ApiPropertyOptional({ example: '' })
  email?: string;
}

export class PrintableInvoiceResponseDto {
  @ApiProperty({ type: PrintableSalonHeaderDto })
  salon!: PrintableSalonHeaderDto;

  @ApiProperty({ example: 'INV-00001' })
  invoiceNumber!: string;

  @ApiProperty({ enum: ['DRAFT', 'ISSUED', 'VOID'], example: 'ISSUED' })
  status!: string;

  @ApiProperty({ enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID'], example: 'UNPAID' })
  paymentStatus!: string;

  @ApiProperty({ example: '2026-11-06T14:30:00.000Z' })
  invoiceDate!: string;

  @ApiProperty({ example: 'Cashier User' })
  cashierName!: string;

  @ApiPropertyOptional({ example: 'Nimal Silva', type: String, nullable: true })
  customerName?: string | null;

  @ApiPropertyOptional({ example: 'CUST-00001', type: String, nullable: true })
  customerCode?: string | null;

  @ApiPropertyOptional({ example: '+94771234567', type: String, nullable: true })
  customerMobile?: string | null;

  @ApiProperty({ type: [InvoiceLineResponseDto] })
  lines!: InvoiceLineResponseDto[];

  @ApiPropertyOptional({
    description: 'Retail product lines (serialized units or quantity SKUs)',
    type: [InvoiceProductLineResponseDto],
  })
  productLines?: InvoiceProductLineResponseDto[];

  @ApiProperty({ example: 'LKR' })
  currency!: string;

  @ApiProperty({ example: '5500.00' })
  subtotal!: string;

  @ApiProperty({ example: '0.00' })
  discountAmount!: string;

  @ApiProperty({ example: '0.00' })
  taxAmount!: string;

  @ApiProperty({ example: '5500.00' })
  totalAmount!: string;

  @ApiProperty({ example: '0.00' })
  paidAmount!: string;

  @ApiProperty({ example: '5500.00' })
  outstandingAmount!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  notes?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  sourceAppointmentNumber?: string | null;

  @ApiProperty({
    description: 'Statutory or payment notice to be printed at bottom of invoice',
    example: 'Awaiting Settlement — This document is an issued salon invoice and does not constitute a payment receipt until payment is confirmed.',
  })
  paymentNotice!: string;

  @ApiPropertyOptional({ type: [PrintablePaymentBreakdownLineDto] })
  paymentBreakdown?: PrintablePaymentBreakdownLineDto[];

  @ApiPropertyOptional({ example: '500.00', description: 'Bank transfers awaiting manager approval' })
  pendingApprovalAmount?: string | null;

  @ApiPropertyOptional({
    enum: ['NONE', 'PENDING_APPROVAL', 'APPROVED'],
    example: 'PENDING_APPROVAL',
  })
  bankApprovalStatus?: string | null;
  @ApiPropertyOptional({
    description: 'Vouchers redeemed on this invoice',
    type: [InvoiceVoucherRedemptionDto],
  })
  voucherBreakdown?: InvoiceVoucherRedemptionDto[];
}
