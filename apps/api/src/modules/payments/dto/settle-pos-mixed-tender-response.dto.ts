import { ApiProperty } from '@nestjs/swagger';
import { PaymentResponseDto } from './payment-response.dto';

export class SettlePosMixedTenderResponseDto {
  @ApiProperty()
  invoiceId!: string;

  @ApiProperty()
  invoiceNumber!: string;

  @ApiProperty({ enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID'] })
  paymentStatus!: string;

  @ApiProperty({ example: '1500.00' })
  paidAmount!: string;

  @ApiProperty({ example: '500.00' })
  outstandingAmount!: string;

  @ApiProperty({ type: [PaymentResponseDto] })
  payments!: PaymentResponseDto[];
}