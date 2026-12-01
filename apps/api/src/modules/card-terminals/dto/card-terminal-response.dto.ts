import { ApiProperty } from '@nestjs/swagger';

export class SettlementBankAccountSummaryDto {
  @ApiProperty({ example: 'ba-uuid-1' })
  id!: string;

  @ApiProperty({ example: 'Commercial Bank - Gents Main' })
  accountAlias!: string;

  @ApiProperty({ example: 'Commercial Bank of Ceylon' })
  bankName!: string;

  @ApiProperty({ example: '•••• •••• 9911' })
  accountNumberMasked!: string;
}

export class TerminalAssignedSectionDto {
  @ApiProperty({ example: 'sec-gents-uuid' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;

  @ApiProperty({ example: true })
  isDefault!: boolean;
}

export class CardTerminalResponseDto {
  @ApiProperty({ example: 'ct-uuid-1' })
  id!: string;

  @ApiProperty({ example: 'TERM-GENTS-01' })
  terminalCode!: string;

  @ApiProperty({ example: 'Gents POS Counter Terminal' })
  terminalName!: string;

  @ApiProperty({ example: 'Commercial Bank' })
  provider!: string;

  @ApiProperty({ example: 'Verifone V200t', nullable: true })
  model!: string | null;

  @ApiProperty({ example: 'SN-VF-8899221', nullable: true })
  serialNumber!: string | null;

  @ApiProperty({ example: 'TID-COMM-001', nullable: true })
  tid!: string | null;

  @ApiProperty({ example: 'ba-uuid-1', nullable: true })
  settlementBankAccountId!: string | null;

  @ApiProperty({ type: SettlementBankAccountSummaryDto, nullable: true })
  settlementBankAccount!: SettlementBankAccountSummaryDto | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: 'Main counter device', nullable: true })
  notes!: string | null;

  @ApiProperty({ type: [TerminalAssignedSectionDto] })
  assignedSections!: TerminalAssignedSectionDto[];

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  updatedAt!: string;
}

export class PaginatedCardTerminalsResponseDto {
  @ApiProperty({ type: [CardTerminalResponseDto] })
  data!: CardTerminalResponseDto[];

  @ApiProperty({ example: 1 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 1 })
  totalPages!: number;
}
