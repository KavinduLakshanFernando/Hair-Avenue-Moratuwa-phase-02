import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentReceiptResponseDto } from './payment-receipt-response.dto';

export class PaymentCreatedBySummary {
  @ApiProperty({ example: 'u1' })
  id!: string;

  @ApiProperty({ example: 'Cashier Staff' })
  fullName!: string;

  @ApiProperty({ example: 'cashier1' })
  username!: string;
}

export class PaymentSectionSummary {
  @ApiProperty({ example: 's1' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class PaymentCardTerminalSummary {
  @ApiProperty({ example: 't1' })
  id!: string;

  @ApiProperty({ example: 'CT-GENTS-01' })
  terminalCode!: string;

  @ApiProperty({ example: 'Gents Counter POS Terminal' })
  terminalName!: string;

  @ApiProperty({ example: 'Commercial Bank' })
  provider!: string;
}

export class PaymentBankAccountSummary {
  @ApiProperty({ example: 'ba1' })
  id!: string;

  @ApiProperty({ example: 'Commercial Bank Gents Account' })
  accountAlias!: string;

  @ApiProperty({ example: 'Commercial Bank' })
  bankName!: string;

  @ApiProperty({ example: '•••• •••• 1234' })
  accountNumberMasked!: string;

  @ApiPropertyOptional({ example: 'Kollupitiya' })
  branch?: string;
}

export class PaymentEvidenceSummary {
  @ApiProperty({ example: 'e1' })
  id!: string;

  @ApiProperty({ example: 'slip_12345.pdf' })
  fileName!: string;

  @ApiProperty({ example: 1048576 })
  fileSize!: number;

  @ApiProperty({ example: 'application/pdf' })
  mimeType!: string;

  @ApiProperty({ example: 'deposit_slip.pdf' })
  originalName!: string;

  @ApiProperty({ example: '2026-11-06T10:30:00.000Z' })
  createdAt!: string;
}

export class PaymentInvoiceCustomerSummary {
  @ApiProperty({ example: 'Nuwan Bandara' })
  fullName!: string;

  @ApiPropertyOptional({ example: '0771234567' })
  phone?: string;
}

export class PaymentInvoiceSummary {
  @ApiProperty({ example: 'inv-uuid' })
  id!: string;

  @ApiProperty({ example: 'INV-00001' })
  invoiceNumber!: string;

  @ApiPropertyOptional({ type: PaymentInvoiceCustomerSummary })
  customer?: PaymentInvoiceCustomerSummary;
}

export class PaymentResponseDto {
  @ApiProperty({ example: 'p1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  id!: string;

  @ApiPropertyOptional({ example: 'u1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  createdById?: string;

  @ApiProperty({ example: 'PAY-00001' })
  paymentNumber!: string;

  @ApiProperty({ example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  invoiceId!: string;

  @ApiProperty({ example: 'INV-00001' })
  invoiceNumber!: string;

  @ApiPropertyOptional({ type: PaymentInvoiceSummary })
  invoice?: PaymentInvoiceSummary;

  @ApiProperty({ example: 'CASH', enum: ['CASH', 'CARD', 'BANK_TRANSFER'] })
  method!: string;

  @ApiProperty({ example: 'CONFIRMED', enum: ['PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED', 'REJECTED'] })
  status!: string;

  @ApiProperty({ example: 5000.0 })
  amount!: number;

  @ApiPropertyOptional({ example: 5000.0 })
  cashTendered?: number;

  @ApiPropertyOptional({ example: 0.0 })
  changeReturned?: number;

  @ApiProperty({ example: 'LKR' })
  currency!: string;

  @ApiPropertyOptional({ example: 'cds-uuid' })
  cashDrawerSessionId?: string;

  @ApiPropertyOptional({ example: 'cdm-uuid' })
  cashDrawerMovementId?: string;

  @ApiPropertyOptional({ type: PaymentCardTerminalSummary })
  cardTerminal?: PaymentCardTerminalSummary;

  @ApiPropertyOptional({ example: 'TXN-984210' })
  terminalTxnRef?: string;

  @ApiPropertyOptional({ example: 'AUTH-49281' })
  cardAuthCode?: string;

  @ApiPropertyOptional({ example: '4321' })
  cardLast4?: string;

  @ApiPropertyOptional({ example: '2026-11-06T10:30:00.000Z' })
  cardConfirmedAt?: string;

  @ApiPropertyOptional({ type: PaymentCreatedBySummary })
  cardConfirmedBy?: PaymentCreatedBySummary;

  // Bank Transfer Properties
  @ApiPropertyOptional({ type: PaymentBankAccountSummary })
  bankAccount?: PaymentBankAccountSummary;

  @ApiPropertyOptional({ example: 'TXN-COM-20261106-9988' })
  bankTransferRef?: string;

  @ApiPropertyOptional({ example: '2026-11-06T10:30:00.000Z' })
  bankTransferDate?: string;

  @ApiPropertyOptional({ example: '2026-11-06T11:15:00.000Z' })
  bankVerifiedAt?: string;

  @ApiPropertyOptional({ type: PaymentCreatedBySummary })
  bankVerifiedBy?: PaymentCreatedBySummary;

  @ApiPropertyOptional({ example: true })
  bankVerifiedAccountChecked?: boolean;

  @ApiPropertyOptional({ example: 'Funds not received in destination account' })
  bankRejectionReason?: string;

  @ApiPropertyOptional({ type: PaymentEvidenceSummary })
  evidence?: PaymentEvidenceSummary;

  @ApiPropertyOptional({ type: PaymentSectionSummary })
  section?: PaymentSectionSummary;

  @ApiPropertyOptional({ example: 'Customer paid with 5000 note' })
  notes?: string;

  @ApiPropertyOptional({ type: PaymentCreatedBySummary })
  createdBy?: PaymentCreatedBySummary;

  @ApiProperty({ example: '2026-11-06T10:30:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-06T10:30:00.000Z' })
  updatedAt!: string;

  @ApiPropertyOptional({ type: PaymentReceiptResponseDto })
  receipt?: PaymentReceiptResponseDto;
}

