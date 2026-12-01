import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CashDrawerMovementType } from '@prisma/client';
import { CashDrawerUserSummaryDto } from './cash-drawer-user-summary.dto';

export class CashDrawerMovementResponseDto {
  @ApiProperty({ example: '109b8fd2-159e-41d3-a442-8819ab281982' })
  id!: string;

  @ApiProperty({ example: 'CDM-00001' })
  movementNumber!: string;

  @ApiProperty({ example: '2b0a1d99-3142-4f11-9a72-88a91cbb2211' })
  sessionId!: string;

  @ApiProperty({ enum: CashDrawerMovementType, example: CashDrawerMovementType.CASH_IN })
  type!: CashDrawerMovementType;

  @ApiProperty({ description: 'Positive monetary amount (LKR)', example: 2500 })
  amount!: number;

  @ApiProperty({ description: 'Signed financial effect derived by backend (+ for CASH_IN, - for CASH_OUT/CASH_DROP)', example: 2500 })
  signedAmount!: number;

  @ApiProperty({ type: CashDrawerUserSummaryDto, description: 'Operator who performed the movement' })
  operator!: CashDrawerUserSummaryDto;

  @ApiProperty({ example: 'Additional morning float added from main vault' })
  reason!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'VOUCHER-988' })
  reference?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'MANUAL' })
  sourceType?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'INV-00102' })
  sourceReference?: string | null;

  @ApiProperty({ example: '2026-11-06T10:15:00.000Z' })
  createdAt!: string;
}
