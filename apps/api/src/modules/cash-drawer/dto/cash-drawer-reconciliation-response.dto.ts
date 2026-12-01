import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CashDrawerSessionStatus } from '@prisma/client';
import { CashDrawerUserSummaryDto } from './cash-drawer-user-summary.dto';
import { CashDrawerMovementResponseDto } from './cash-drawer-movement-response.dto';

export class CashDrawerReconciliationResponseDto {
  @ApiProperty({ example: '2b0a1d99-3142-4f11-9a72-88a91cbb2211' })
  sessionId!: string;

  @ApiProperty({ example: 'CDS-00001' })
  sessionNumber!: string;

  @ApiProperty({ enum: CashDrawerSessionStatus, example: CashDrawerSessionStatus.CLOSED })
  status!: CashDrawerSessionStatus;

  @ApiProperty({ description: 'Opening cash float amount (LKR)', example: 5000 })
  openingCash!: number;

  @ApiProperty({ example: '2026-11-06T08:30:00.000Z' })
  openedAt!: string;

  @ApiProperty({ type: CashDrawerUserSummaryDto, description: 'Cashier who opened this session' })
  openedBy!: CashDrawerUserSummaryDto;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2026-11-06T18:00:00.000Z' })
  closedAt?: string | null;

  @ApiPropertyOptional({ type: CashDrawerUserSummaryDto, nullable: true, description: 'User who closed this session' })
  closedBy?: CashDrawerUserSummaryDto | null;

  @ApiProperty({ description: 'Total Cash In movements (LKR)', example: 2000 })
  totalCashIn!: number;

  @ApiProperty({ description: 'Total Cash Out movements (LKR)', example: 500 })
  totalCashOut!: number;

  @ApiProperty({ description: 'Total Cash Drops transferred to safe (LKR)', example: 3000 })
  totalCashDrop!: number;

  @ApiProperty({ description: 'Net movement effect (Cash In - Cash Out - Cash Drops)', example: -1500 })
  netMovementEffect!: number;

  @ApiProperty({ description: 'Expected closing cash balance (Opening + Net movements)', example: 3500 })
  expectedCash!: number;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Actual counted cash entered at closing (LKR)', example: 3500 })
  actualCountedCash?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Cash variance (Counted - Expected). Negative = shortage, positive = overage, 0 = balanced.',
    example: 0,
  })
  cashVariance?: number | null;

  @ApiProperty({
    description: 'Classification of variance: BALANCED, SHORTAGE, OVERAGE, or PENDING if session is still OPEN',
    example: 'BALANCED',
  })
  varianceStatus!: 'BALANCED' | 'SHORTAGE' | 'OVERAGE' | 'PENDING';

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Shift ended cleanly with balanced drawer' })
  closingNotes?: string | null;

  @ApiProperty({ example: false })
  isManagerOverride!: boolean;

  @ApiPropertyOptional({ type: CashDrawerUserSummaryDto, nullable: true })
  overrideManager?: CashDrawerUserSummaryDto | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Emergency manager sign-off' })
  overrideReason?: string | null;

  @ApiProperty({ description: 'All movement records belonging to this session', type: [CashDrawerMovementResponseDto] })
  movements!: CashDrawerMovementResponseDto[];
}
