import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CashDrawerCountEventType } from '@prisma/client';

export class CashDrawerCountEventResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  sessionId!: string;

  @ApiProperty({ enum: CashDrawerCountEventType })
  eventType!: CashDrawerCountEventType;

  @ApiProperty()
  countedTotal!: number;

  @ApiPropertyOptional()
  denominationBreakdown?: Record<string, number> | null;

  @ApiPropertyOptional()
  notes?: string | null;

  @ApiProperty()
  recordedById!: string;

  @ApiProperty()
  createdAt!: string;
}