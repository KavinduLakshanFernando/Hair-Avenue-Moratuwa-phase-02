import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InvoiceVoucherRedemptionDto {
  @ApiProperty({ example: '0042' })
  voucherCode!: string;

  @ApiProperty({ enum: ['PAID', 'FREE'] })
  voucherType!: 'PAID' | 'FREE';

  @ApiProperty({ example: '1000.00' })
  appliedValue!: string;

  @ApiPropertyOptional({
    description: 'Complimentary amount for free vouchers',
    example: '500.00',
    nullable: true,
  })
  complimentaryValue?: string | null;

  @ApiProperty({ example: 'Paid gift voucher tender' })
  label!: string;

  @ApiProperty({ example: '2026-11-23T12:00:00.000Z' })
  redeemedAt!: string;
}