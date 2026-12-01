import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReceiptSalonInfo {
  @ApiProperty({ example: 'Hair Avenue Salon' })
  name!: string;

  @ApiProperty({ example: 'Main Branch - Colombo' })
  branch!: string;

  @ApiProperty({ example: '123 Galle Road, Colombo 03, Sri Lanka' })
  address!: string;

  @ApiProperty({ example: '+94 11 234 5678' })
  phone!: string;

  @ApiPropertyOptional({ example: 'TIN-987654321' })
  taxRegistration?: string;
}

export class ReceiptInvoiceSummary {
  @ApiProperty({ example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  id!: string;

  @ApiProperty({ example: 'INV-00001' })
  invoiceNumber!: string;

  @ApiProperty({ example: '2026-11-06T09:00:00.000Z' })
  issuedAt!: string;

  @ApiProperty({ example: 7500.0 })
  totalAmount!: number;

  @ApiProperty({ example: 7500.0 })
  paidAmount!: number;

  @ApiProperty({ example: 0.0 })
  outstandingAmount!: number;

  @ApiProperty({ example: 'PAID' })
  paymentStatus!: string;
}

export class ReceiptCustomerSummary {
  @ApiProperty({ example: 'Kavindu Perera' })
  fullName!: string;

  @ApiPropertyOptional({ example: 'CUST-00001' })
  code?: string;

  @ApiPropertyOptional({ example: '+94771234567' })
  mobileNumber?: string;
}

export class ReceiptCashierSummary {
  @ApiProperty({ example: 'u1' })
  id!: string;

  @ApiProperty({ example: 'Cashier Staff' })
  fullName!: string;

  @ApiProperty({ example: 'cashier1' })
  username!: string;
}

export class ReceiptSectionSummary {
  @ApiProperty({ example: 's1' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class ReceiptPaymentDetail {
  @ApiProperty({ example: 'PAY-00001' })
  paymentNumber!: string;

  @ApiProperty({ example: 'CASH', enum: ['CASH', 'CARD', 'BANK_TRANSFER'] })
  method!: string;

  @ApiProperty({ example: 5000.0 })
  amount!: number;

  @ApiPropertyOptional({ example: 5000.0 })
  cashTendered?: number;

  @ApiPropertyOptional({ example: 0.0 })
  changeReturned?: number;

  @ApiPropertyOptional({ example: 'CT-GENTS-01' })
  cardTerminalCode?: string;

  @ApiPropertyOptional({ example: 'TXN-984210' })
  terminalTxnRef?: string;

  @ApiPropertyOptional({ example: 'AUTH-49281' })
  cardAuthCode?: string;

  @ApiPropertyOptional({ example: '4321' })
  cardLast4?: string;
}

export class PaymentReceiptResponseDto {
  @ApiProperty({ example: 'r1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  id!: string;

  @ApiProperty({ example: 'REC-00001' })
  receiptNumber!: string;

  @ApiProperty({ example: 'p1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  paymentId!: string;

  @ApiProperty({ example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  invoiceId!: string;

  @ApiProperty({ example: '2026-11-06T10:30:00.000Z' })
  receiptDate!: string;

  @ApiProperty({ type: ReceiptSalonInfo })
  salon!: ReceiptSalonInfo;

  @ApiProperty({ type: ReceiptInvoiceSummary })
  invoice!: ReceiptInvoiceSummary;

  @ApiPropertyOptional({ type: ReceiptCustomerSummary })
  customer?: ReceiptCustomerSummary;

  @ApiProperty({ type: ReceiptCashierSummary })
  cashier!: ReceiptCashierSummary;

  @ApiProperty({ type: ReceiptSectionSummary })
  section!: ReceiptSectionSummary;

  @ApiProperty({ type: ReceiptPaymentDetail })
  payment!: ReceiptPaymentDetail;
}

