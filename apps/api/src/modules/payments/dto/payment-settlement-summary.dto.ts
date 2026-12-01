import { ApiProperty } from '@nestjs/swagger';

export class PaymentSettlementSummaryDto {
  @ApiProperty({ example: '125000.00', description: 'Sum of CONFIRMED payment amounts matching filters' })
  totalConfirmedCollections!: string;

  @ApiProperty({ example: '45000.00' })
  cashCollections!: string;

  @ApiProperty({ example: '60000.00' })
  cardCollections!: string;

  @ApiProperty({ example: '20000.00' })
  bankTransferCollections!: string;

  @ApiProperty({
    example: '15000.00',
    description: 'PENDING card and bank transfer amounts awaiting verification',
  })
  pendingVerification!: string;

  @ApiProperty({
    example: '0.00',
    description: 'Authoritative refund total (reserved until refund workflow TASK-009D)',
  })
  refunds!: string;

  @ApiProperty({ example: '125000.00', description: 'totalConfirmedCollections minus refunds' })
  netCollections!: string;

  @ApiProperty({ example: 42 })
  transactionCount!: number;
}