import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CashDrawerSessionStatus } from '@prisma/client';
import { CashDrawerUserSummaryDto } from './cash-drawer-user-summary.dto';
import { CashDrawerBalanceResponseDto } from './cash-drawer-balance-response.dto';

export class CashDrawerSessionResponseDto {
  @ApiProperty({ example: '2b0a1d99-3142-4f11-9a72-88a91cbb2211' })
  id!: string;

  @ApiProperty({ example: 'CDS-00001' })
  sessionNumber!: string;

  @ApiProperty({ example: 'MAIN' })
  drawerCode!: string;

  @ApiProperty({ enum: CashDrawerSessionStatus, example: CashDrawerSessionStatus.OPEN })
  status!: CashDrawerSessionStatus;

  @ApiProperty({ description: 'Opening cash amount (LKR)', example: 5000 })
  openingCash!: number;

  @ApiProperty({ example: '2026-11-06T08:30:00.000Z' })
  openedAt!: string;

  @ApiProperty({ type: CashDrawerUserSummaryDto, description: 'Cashier who opened this session' })
  openedBy!: CashDrawerUserSummaryDto;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2026-11-06T18:00:00.000Z' })
  closedAt?: string | null;

  @ApiPropertyOptional({ type: CashDrawerUserSummaryDto, nullable: true, description: 'User who closed this session' })
  closedBy?: CashDrawerUserSummaryDto | null;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Calculated expected cash at closing (LKR)', example: 25000 })
  expectedClosingCash?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Physically counted cash entered at closing (LKR)', example: 25000 })
  actualCountedCash?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Cash discrepancy variance (Counted - Expected). Negative = shortage, positive = overage, 0 = balanced.',
    example: 0,
  })
  cashVariance?: number | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Evening reconciliation count verified' })
  closingNotes?: string | null;

  @ApiProperty({ description: 'Whether this session was emergency closed by a manager override', example: false })
  isManagerOverride!: boolean;

  @ApiPropertyOptional({ type: CashDrawerUserSummaryDto, nullable: true, description: 'Manager who performed the emergency override close' })
  overrideManager?: CashDrawerUserSummaryDto | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Emergency shift takeover due to illness' })
  overrideReason?: string | null;

  @ApiPropertyOptional({ type: CashDrawerBalanceResponseDto, description: 'Real-time computed balance breakdown (for OPEN sessions)' })
  balance?: CashDrawerBalanceResponseDto;

  @ApiProperty({ example: '2026-11-06T08:30:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-06T18:00:00.000Z' })
  updatedAt!: string;
}
