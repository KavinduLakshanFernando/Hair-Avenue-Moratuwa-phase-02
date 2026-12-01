import { ApiProperty } from '@nestjs/swagger';

export class SectionInvoiceCountSummaryDto {
  @ApiProperty({ example: 12 })
  gents!: number;

  @ApiProperty({ example: 18 })
  ladies!: number;

  @ApiProperty({ example: 3 })
  weddings!: number;
}

export class CardCollectionByTerminalDto {
  @ApiProperty()
  terminalId!: string;

  @ApiProperty()
  terminalCode!: string;

  @ApiProperty()
  terminalName!: string;

  @ApiProperty({ nullable: true })
  bankAccountId!: string | null;

  @ApiProperty({ nullable: true, description: 'Alias only — full account number never exposed to cashiers' })
  bankAccountAlias!: string | null;

  @ApiProperty()
  transactionCount!: number;

  @ApiProperty()
  grossAmount!: number;

  @ApiProperty()
  refundAmount!: number;

  @ApiProperty()
  netAmount!: number;

  @ApiProperty()
  requiresReview!: boolean;
}

export class SectionRevenueSummaryDto {
  @ApiProperty({ example: 12500 })
  gents!: number;

  @ApiProperty({ example: 9800 })
  ladies!: number;

  @ApiProperty({ example: 45000 })
  weddings!: number;

  @ApiProperty({ example: 6200 })
  retail!: number;

  @ApiProperty({ example: 0 })
  other!: number;
}

export class CollectionSummaryDto {
  @ApiProperty({ example: 18000 })
  cash!: number;

  @ApiProperty({ example: 22000 })
  card!: number;

  @ApiProperty({ example: 5000 })
  bankTransfer!: number;

  @ApiProperty({ example: 45000 })
  total!: number;
}

export class CashMovementSummaryDto {
  @ApiProperty({ description: 'POS cash settlements posted to drawer', example: 18000 })
  posCashCollections!: number;

  @ApiProperty({ example: 2000 })
  manualCashIn!: number;

  @ApiProperty({ example: 500 })
  cashExpensesOut!: number;

  @ApiProperty({ example: 0 })
  staffAdvanceOut!: number;

  @ApiProperty({ example: 0 })
  refundOut!: number;

  @ApiProperty({ example: 3000 })
  safeDrops!: number;

  @ApiProperty({ example: 200 })
  otherCashOut!: number;

  @ApiProperty({ example: 20000 })
  totalCashIn!: number;

  @ApiProperty({ example: 700 })
  totalCashOut!: number;

  @ApiProperty({ example: 3000 })
  totalCashDrop!: number;
}

export class CashDrawerSessionSummaryResponseDto {
  @ApiProperty()
  sessionId!: string;

  @ApiProperty({ example: 73500 })
  totalSalesRevenue!: number;

  @ApiProperty({ example: 28, description: 'Distinct invoices with collections in this session window' })
  distinctInvoiceCount!: number;

  @ApiProperty({ type: SectionRevenueSummaryDto })
  sectionRevenue!: SectionRevenueSummaryDto;

  @ApiProperty({ type: SectionInvoiceCountSummaryDto })
  sectionInvoiceCounts!: SectionInvoiceCountSummaryDto;

  @ApiProperty({ type: CollectionSummaryDto })
  collections!: CollectionSummaryDto;

  @ApiProperty({ type: [CardCollectionByTerminalDto] })
  cardCollectionsByTerminal!: CardCollectionByTerminalDto[];

  @ApiProperty({ type: CashMovementSummaryDto })
  cashMovements!: CashMovementSummaryDto;
}