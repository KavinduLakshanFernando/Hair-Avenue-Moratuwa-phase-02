import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentResponseDto } from './payment-response.dto';

export class SettlementCustomerSummary {
  @ApiProperty({ example: 'c1' })
  id!: string;

  @ApiProperty({ example: 'Kavindu Perera' })
  fullName!: string;

  @ApiPropertyOptional({ example: '+94771234567' })
  mobileNumber?: string;
}

export class SettlementSectionSummary {
  @ApiProperty({ example: 's1' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class SettlementDrawerSummary {
  @ApiProperty({ example: true })
  hasActiveSession!: boolean;

  @ApiPropertyOptional({ example: 'cds-123' })
  sessionId?: string;

  @ApiPropertyOptional({ example: 'CDS-00001' })
  sessionNumber?: string;

  @ApiPropertyOptional({ example: 'Main Salon Cash Drawer' })
  drawerName?: string;
}

export class SettlementCardTerminalSummary {
  @ApiProperty({ example: 't1' })
  id!: string;

  @ApiProperty({ example: 'CT-GENTS-01' })
  terminalCode!: string;

  @ApiProperty({ example: 'Gents Counter POS Terminal' })
  terminalName!: string;

  @ApiProperty({ example: 'Commercial Bank' })
  provider!: string;

  @ApiProperty({ example: true })
  isDefault!: boolean;
}

export class SettlementBankAccountSummary {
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

  @ApiProperty({ example: true })
  isDefault!: boolean;
}

export class InvoiceSettlementContextResponseDto {
  @ApiProperty({ example: 'inv-123' })
  invoiceId!: string;

  @ApiProperty({ example: 'INV-00001' })
  invoiceNumber!: string;

  @ApiProperty({ example: 'ISSUED', enum: ['DRAFT', 'ISSUED', 'VOID'] })
  status!: string;

  @ApiProperty({ example: 'PARTIALLY_PAID', enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID'] })
  paymentStatus!: string;

  @ApiProperty({ example: 7500.0 })
  totalAmount!: number;

  @ApiProperty({ example: 2500.0 })
  paidAmount!: number;

  @ApiProperty({ example: 5000.0 })
  outstandingAmount!: number;

  @ApiProperty({ example: 'LKR' })
  currency!: string;

  @ApiProperty({ example: false })
  isMixedSection!: boolean;

  @ApiPropertyOptional({ type: SettlementSectionSummary })
  section?: SettlementSectionSummary;

  @ApiPropertyOptional({ type: SettlementCustomerSummary })
  customer?: SettlementCustomerSummary;

  @ApiProperty({ type: SettlementDrawerSummary })
  activeCashDrawerSession!: SettlementDrawerSummary;

  @ApiProperty({ type: [SettlementCardTerminalSummary] })
  eligibleCardTerminals!: SettlementCardTerminalSummary[];

  @ApiProperty({ type: [SettlementBankAccountSummary] })
  eligibleBankAccounts!: SettlementBankAccountSummary[];

  @ApiProperty({ type: [PaymentResponseDto] })
  existingPayments!: PaymentResponseDto[];

  @ApiProperty({ example: true })
  canCollectCash!: boolean;

  @ApiProperty({ example: true })
  canCollectCard!: boolean;

  @ApiProperty({ example: true })
  canCollectBankTransfer!: boolean;

  @ApiPropertyOptional({
    example: null,
    description: 'Reason if settlement is blocked (e.g. mixed-section policy TBD-004, draft invoice, or void)',
  })
  settlementBlockedReason?: string | null;
}

