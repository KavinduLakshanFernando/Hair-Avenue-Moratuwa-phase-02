import { ApiProperty } from '@nestjs/swagger';
import { CashDrawerMovementLedgerItemDto } from './cash-drawer-movement-ledger-item.dto';

export class PaginatedMovementLedgerResponseDto {
  @ApiProperty({ type: [CashDrawerMovementLedgerItemDto] })
  data!: CashDrawerMovementLedgerItemDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 25 })
  limit!: number;

  @ApiProperty({ example: 2 })
  totalPages!: number;
}