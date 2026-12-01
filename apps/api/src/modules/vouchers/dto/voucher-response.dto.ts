import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  VoucherType,
  VoucherBenefitType,
  VoucherStatus,
  VoucherActivationMode,
} from '@prisma/client';

export class VoucherResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: '0001' })
  voucherCode!: string;

  @ApiProperty({ enum: VoucherType })
  type!: VoucherType;

  @ApiProperty({ enum: VoucherBenefitType })
  benefitType!: VoucherBenefitType;

  @ApiPropertyOptional()
  faceValue?: number;

  @ApiPropertyOptional()
  purchasePrice?: number;

  @ApiPropertyOptional()
  percentageValue?: number;

  @ApiPropertyOptional()
  serviceId?: string;

  @ApiPropertyOptional()
  serviceName?: string;

  @ApiProperty({ enum: VoucherStatus })
  status!: VoucherStatus;

  @ApiProperty({ enum: VoucherActivationMode })
  activationMode!: VoucherActivationMode;

  @ApiProperty()
  validFrom!: string;

  @ApiProperty()
  expiresAt!: string;

  @ApiProperty({ example: false })
  isExpired!: boolean;

  @ApiProperty({ example: false })
  isExpiringSoon!: boolean;

  @ApiProperty({ example: 45 })
  daysRemaining!: number;

  @ApiPropertyOptional()
  purchaserCustomerId?: string;

  @ApiPropertyOptional()
  purchaserName?: string;

  @ApiPropertyOptional()
  recipientCustomerId?: string;

  @ApiPropertyOptional()
  recipientName?: string;

  @ApiPropertyOptional()
  recipientPhone?: string;

  @ApiProperty()
  issuedById!: string;

  @ApiPropertyOptional()
  issuedByName?: string;

  @ApiProperty()
  issuedAt!: string;

  @ApiPropertyOptional()
  issueReason?: string;

  @ApiPropertyOptional()
  redeemedAt?: string;

  @ApiPropertyOptional()
  redeemedById?: string;

  @ApiPropertyOptional()
  redeemedByName?: string;

  @ApiPropertyOptional()
  redeemedInvoiceId?: string;

  @ApiPropertyOptional()
  redeemedInvoiceNumber?: string;

  @ApiPropertyOptional()
  redemptionAmount?: number;

  @ApiPropertyOptional()
  cancellationReason?: string;

  @ApiPropertyOptional()
  cancelledAt?: string;

  @ApiPropertyOptional()
  blockedAt?: string;

  @ApiPropertyOptional()
  blockedReason?: string;

  @ApiPropertyOptional()
  reissuedFromId?: string;

  @ApiPropertyOptional({ type: [String] })
  allowedSectionIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  allowedSectionNames?: string[];

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class VoucherValidationResultDto {
  @ApiProperty({ example: true })
  isValid!: boolean;

  @ApiPropertyOptional({ example: 'Voucher is active and eligible for redemption' })
  message?: string;

  @ApiPropertyOptional()
  voucher?: VoucherResponseDto;

  @ApiPropertyOptional({ example: 5000, description: 'Monetary discount/tender applicable to the invoice' })
  applicableAmount?: number;

  @ApiPropertyOptional({ example: 'VOUCHER', description: 'Tender type for paid voucher, DISCOUNT for free voucher' })
  redemptionTreatment?: 'TENDER' | 'DISCOUNT';
}

export class PrintableVoucherDto {
  @ApiProperty()
  salonName!: string;

  @ApiProperty()
  branch!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty()
  phone!: string;

  @ApiProperty({ example: '0001' })
  voucherCode!: string;

  @ApiProperty({ enum: VoucherType })
  type!: VoucherType;

  @ApiProperty({ enum: VoucherBenefitType })
  benefitType!: VoucherBenefitType;

  @ApiProperty({ example: 'LKR 10,000.00' })
  benefitSummary!: string;

  @ApiPropertyOptional()
  faceValue?: number;

  @ApiPropertyOptional()
  percentageValue?: number;

  @ApiPropertyOptional()
  serviceName?: string;

  @ApiProperty()
  issueDate!: string;

  @ApiProperty()
  validFrom!: string;

  @ApiProperty()
  expiresAt!: string;

  @ApiPropertyOptional()
  recipientName?: string;

  @ApiProperty({ type: [String] })
  applicableSections!: string[];

  @ApiProperty()
  issuedByName!: string;

  @ApiProperty({ example: 'One-Time Use Only. Cannot be redeemed partially or exchanged for cash.' })
  terms!: string;

  @ApiProperty()
  isReprint!: boolean;
}

export class VoucherSummaryKpiDto {
  @ApiProperty()
  totalIssued!: number;

  @ApiProperty()
  totalPaidVouchers!: number;

  @ApiProperty()
  totalFreeVouchers!: number;

  @ApiProperty()
  totalActive!: number;

  @ApiProperty()
  totalRedeemed!: number;

  @ApiProperty()
  totalExpired!: number;

  @ApiProperty()
  totalCancelled!: number;

  @ApiProperty()
  totalBlocked!: number;

  @ApiProperty({ example: 150000 })
  outstandingPaidVoucherLiability!: number;

  @ApiProperty({ example: 350000 })
  totalPaidVoucherSalesVolume!: number;

  @ApiProperty({ example: 45000 })
  totalComplimentaryDiscountsRedeemed!: number;
}
