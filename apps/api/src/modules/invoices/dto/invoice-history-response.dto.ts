import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InvoiceHistoryResponseDto {
  @ApiProperty({ description: 'History event ID', example: 'h1e2d3c4-b5a6-7890-1234-56789abcdef0' })
  id!: string;

  @ApiProperty({ description: 'Invoice ID', example: 'f1e2d3c4-b5a6-7890-1234-56789abcdef0' })
  invoiceId!: string;

  @ApiProperty({ description: 'Action performed', example: 'CREATED_DRAFT' })
  action!: string;

  @ApiProperty({ description: 'Human-readable action summary', example: 'Created draft invoice with 2 service lines' })
  changeSummary!: string;

  @ApiPropertyOptional({ description: 'Optional change diff payload', nullable: true })
  diff?: any;

  @ApiPropertyOptional({ description: 'User ID who performed the action', nullable: true })
  actorId?: string | null;

  @ApiPropertyOptional({ description: 'Actor username or full name', nullable: true })
  actorName?: string | null;

  @ApiProperty({ description: 'Created timestamp' })
  createdAt!: string;
}

