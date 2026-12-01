import { ApiProperty } from '@nestjs/swagger';

export class AssignedSectionSummaryDto {
  @ApiProperty({ example: 'sec-gents-uuid' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;

  @ApiProperty({ example: true })
  isDefault!: boolean;
}

export class BankAccountResponseDto {
  @ApiProperty({ example: 'ba-uuid-1' })
  id!: string;

  @ApiProperty({ example: 'Commercial Bank - Gents Main' })
  accountAlias!: string;

  @ApiProperty({ example: 'Commercial Bank of Ceylon' })
  bankName!: string;

  @ApiProperty({ example: 'Hair Avenue Pvt Ltd' })
  accountHolderName!: string;

  @ApiProperty({
    description: 'Masked account number protecting sensitive financial digits',
    example: '•••• •••• 9911',
  })
  accountNumberMasked!: string;

  @ApiProperty({ example: 'Colombo 03', nullable: true })
  branch!: string | null;

  @ApiProperty({ example: 'LKR' })
  currency!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: 'Primary collection account', nullable: true })
  notes!: string | null;

  @ApiProperty({
    type: [AssignedSectionSummaryDto],
    description: 'Salon sections currently utilizing this bank account',
  })
  assignedSections!: AssignedSectionSummaryDto[];

  @ApiProperty({
    description: 'Number of card terminals settled into this bank account',
    example: 1,
  })
  linkedTerminalCount!: number;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  updatedAt!: string;
}

export class PaginatedBankAccountsResponseDto {
  @ApiProperty({ type: [BankAccountResponseDto] })
  data!: BankAccountResponseDto[];

  @ApiProperty({ example: 1 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 1 })
  totalPages!: number;
}
