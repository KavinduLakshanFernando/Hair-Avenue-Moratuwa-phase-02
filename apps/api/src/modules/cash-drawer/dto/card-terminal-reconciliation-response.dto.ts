import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CardTerminalReconciliationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  cardTerminalId!: string;

  @ApiProperty()
  terminalCode!: string;

  @ApiProperty()
  terminalName!: string;

  @ApiPropertyOptional({ nullable: true })
  bankAccountAlias!: string | null;

  @ApiProperty()
  businessDate!: string;

  @ApiPropertyOptional({ nullable: true })
  settlementBatchId!: string | null;

  @ApiProperty()
  systemGrossAmount!: number;

  @ApiProperty()
  systemNetAmount!: number;

  @ApiProperty()
  systemTransactionCount!: number;

  @ApiPropertyOptional({ nullable: true })
  machineBatchAmount!: number | null;

  @ApiPropertyOptional({ nullable: true })
  machineTransactionCount!: number | null;

  @ApiProperty()
  differenceAmount!: number;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional({ nullable: true })
  evidenceRef!: string | null;

  @ApiPropertyOptional({ nullable: true })
  notes!: string | null;

  @ApiPropertyOptional({ nullable: true })
  reviewNotes!: string | null;

  @ApiProperty()
  enteredByName!: string;

  @ApiPropertyOptional({ nullable: true })
  reviewedByName!: string | null;

  @ApiProperty()
  createdAt!: string;
}