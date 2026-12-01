import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentResponseDto } from './payment-response.dto';

export class PaymentCustomerSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  customerCode!: string;

  @ApiProperty()
  fullName!: string;

  @ApiPropertyOptional()
  mobileNumber?: string;
}

export class PaymentListItemDto extends PaymentResponseDto {
  @ApiPropertyOptional({ type: PaymentCustomerSummaryDto })
  customer?: PaymentCustomerSummaryDto;

  @ApiPropertyOptional({ example: 'PARTIALLY_PAID' })
  invoicePaymentStatus?: string;

  @ApiProperty({
    description: 'True when the parent invoice has two or more distinct payment methods recorded',
  })
  isMixedInvoice!: boolean;

  @ApiPropertyOptional({ description: 'Card terminal slip ref or bank transfer reference when applicable' })
  slipOrBankReference?: string;
}

export class PaginatedPaymentListDto {
  @ApiProperty({ type: [PaymentListItemDto] })
  items!: PaymentListItemDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}