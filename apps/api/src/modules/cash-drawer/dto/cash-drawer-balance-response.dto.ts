import { ApiProperty } from '@nestjs/swagger';

export class CashDrawerBalanceResponseDto {
  @ApiProperty({ description: 'Active session identifier', example: '2b0a1d99-3142-4f11-9a72-88a91cbb2211' })
  sessionId!: string;

  @ApiProperty({ example: 'CDS-00001' })
  sessionNumber!: string;

  @ApiProperty({ description: 'Opening cash float amount (LKR)', example: 5000 })
  openingCash!: number;

  @ApiProperty({ description: 'Total manual cash added via CASH_IN (LKR)', example: 2000 })
  totalCashIn!: number;

  @ApiProperty({ description: 'Total manual cash removed via CASH_OUT (LKR)', example: 500 })
  totalCashOut!: number;

  @ApiProperty({ description: 'Total cash transferred to safe via CASH_DROP (LKR)', example: 3000 })
  totalCashDrop!: number;

  @ApiProperty({
    description: 'Current real-time calculated expected cash balance in drawer (Opening + Cash In - Cash Out - Cash Drops)',
    example: 3500,
  })
  expectedCash!: number;

  @ApiProperty({ description: 'Count of movements recorded in this session', example: 4 })
  movementCount!: number;
}

