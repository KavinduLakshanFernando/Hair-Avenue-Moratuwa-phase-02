import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentListItemDto } from './payment-list-item.dto';
import { PaymentResponseDto } from './payment-response.dto';

export class PaymentSettlementInvoiceSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  invoiceNumber!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  paymentStatus!: string;

  @ApiProperty()
  totalAmount!: number;

  @ApiProperty()
  paidAmount!: number;

  @ApiProperty()
  outstandingAmount!: number;

  @ApiPropertyOptional()
  discountAmount?: number;
}

export class PaymentAuditEventSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  action!: string;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional()
  actorUsername?: string;

  @ApiProperty()
  createdAt!: string;

  @ApiPropertyOptional()
  details?: string;
}

export class PaymentSettlementDetailDto {
  @ApiProperty({ type: PaymentListItemDto })
  payment!: PaymentListItemDto;

  @ApiProperty({ type: PaymentSettlementInvoiceSummaryDto })
  invoice!: PaymentSettlementInvoiceSummaryDto;

  @ApiProperty({
    type: [PaymentResponseDto],
    description: 'All payment allocations on the same invoice',
  })
  invoiceAllocations!: PaymentResponseDto[];

  @ApiProperty({ type: [PaymentAuditEventSummaryDto] })
  auditTrail!: PaymentAuditEventSummaryDto[];
}