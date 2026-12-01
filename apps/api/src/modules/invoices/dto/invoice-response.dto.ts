import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InvoiceLineResponseDto } from './invoice-line-response.dto';
import { InvoiceProductLineResponseDto } from './invoice-product-line-response.dto';
import { InvoiceHistoryResponseDto } from './invoice-history-response.dto';
import { InvoiceVoucherRedemptionDto } from './invoice-voucher-redemption.dto';

export class InvoiceResponseDto {
  @ApiProperty({ description: 'Invoice UUID', example: 'f1e2d3c4-b5a6-7890-1234-56789abcdef0' })
  id!: string;

  @ApiProperty({ description: 'Sequential unique invoice number', example: 'INV-00001' })
  invoiceNumber!: string;

  @ApiPropertyOptional({ description: 'Customer ID (null for walk-in)', type: String, nullable: true })
  customerId?: string | null;

  @ApiPropertyOptional({ description: 'Customer full name (null for walk-in)', type: String, nullable: true, example: 'Nimal Silva' })
  customerName?: string | null;

  @ApiPropertyOptional({ description: 'Customer mobile number (null for walk-in)', type: String, nullable: true, example: '+94771234567' })
  customerMobile?: string | null;

  @ApiPropertyOptional({ description: 'Customer code (null for walk-in)', type: String, nullable: true, example: 'CUST-00001' })
  customerCode?: string | null;

  @ApiProperty({ description: 'Invoice lifecycle status', enum: ['DRAFT', 'ISSUED', 'VOID'], example: 'DRAFT' })
  status!: 'DRAFT' | 'ISSUED' | 'VOID';

  @ApiProperty({ description: 'Invoice settlement payment status', enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID'], example: 'UNPAID' })
  paymentStatus!: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';

  @ApiProperty({ description: 'Currency code', example: 'LKR' })
  currency!: string;

  @ApiProperty({ description: 'Subtotal amount as decimal string', example: '5500.00' })
  subtotal!: string;

  @ApiProperty({ description: 'Discount amount as decimal string', example: '0.00' })
  discountAmount!: string;

  @ApiProperty({ description: 'Tax amount as decimal string', example: '0.00' })
  taxAmount!: string;

  @ApiProperty({ description: 'Total invoice amount as decimal string', example: '5500.00' })
  totalAmount!: string;

  @ApiProperty({ description: 'Total paid amount as decimal string', example: '0.00' })
  paidAmount!: string;

  @ApiProperty({ description: 'Outstanding balance amount as decimal string', example: '5500.00' })
  outstandingAmount!: string;

  @ApiPropertyOptional({ description: 'Cashier or billing remarks', type: String, nullable: true })
  notes?: string | null;

  @ApiPropertyOptional({ description: 'Justification reason if voided', type: String, nullable: true })
  voidReason?: string | null;

  @ApiPropertyOptional({ description: 'Source appointment ID if converted from appointment', type: String, nullable: true })
  appointmentId?: string | null;

  @ApiPropertyOptional({ description: 'Source appointment number if converted from appointment', type: String, nullable: true, example: 'APT-00001' })
  appointmentNumber?: string | null;

  @ApiPropertyOptional({
    description:
      'POS billing / payment-routing section (cash drawer and card terminal context). Distinct from line-level service sections on mixed bills.',
    type: String,
    nullable: true,
  })
  billingSectionId?: string | null;

  @ApiPropertyOptional({ description: 'Billing section code', example: 'GENTS', type: String, nullable: true })
  billingSectionCode?: string | null;

  @ApiPropertyOptional({ description: 'Billing section display name', example: 'Gents Saloon', type: String, nullable: true })
  billingSectionName?: string | null;

  @ApiProperty({ description: 'User ID of cashier/creator' })
  createdById!: string;

  @ApiPropertyOptional({ description: 'Name of cashier/creator', type: String, nullable: true, example: 'Admin User' })
  createdByName?: string | null;

  @ApiPropertyOptional({ description: 'User ID of staff who issued the invoice', type: String, nullable: true })
  issuedById?: string | null;

  @ApiPropertyOptional({ description: 'Name of staff who issued the invoice', type: String, nullable: true })
  issuedByName?: string | null;

  @ApiPropertyOptional({ description: 'User ID of staff who voided the invoice', type: String, nullable: true })
  voidedById?: string | null;

  @ApiPropertyOptional({ description: 'Name of staff who voided the invoice', type: String, nullable: true })
  voidedByName?: string | null;

  @ApiProperty({ description: 'Created timestamp' })
  createdAt!: string;

  @ApiProperty({ description: 'Updated timestamp' })
  updatedAt!: string;

  @ApiPropertyOptional({ description: 'Issued timestamp', type: String, nullable: true })
  issuedAt?: string | null;

  @ApiPropertyOptional({ description: 'Voided timestamp', type: String, nullable: true })
  voidedAt?: string | null;

  @ApiProperty({ description: 'List of invoice line items', type: [InvoiceLineResponseDto] })
  lines!: InvoiceLineResponseDto[];

  @ApiPropertyOptional({
    description: 'Retail product lines when present on combined POS invoices',
    type: [InvoiceProductLineResponseDto],
  })
  productLines?: InvoiceProductLineResponseDto[];

  @ApiPropertyOptional({ description: 'Audit history of invoice transitions', type: [InvoiceHistoryResponseDto] })
  history?: InvoiceHistoryResponseDto[];

  @ApiPropertyOptional({
    description: 'Gift vouchers applied to this invoice (non-reversed)',
    type: [InvoiceVoucherRedemptionDto],
  })
  voucherRedemptions?: InvoiceVoucherRedemptionDto[];

  @ApiPropertyOptional({
    description: 'Salon-facing settlement label: Cash, Card, Bank Transfer, Voucher, or Mix',
    example: 'Mix',
  })
  settlementTenderLabel?: string | null;

  @ApiPropertyOptional({
    description: 'Confirmed tender lines for detail views (mixed breakdown)',
    example: [{ method: 'Cash', amount: '2000.00' }],
  })
  paymentTenderLines?: Array<{ method: string; amount: string }>;
}
