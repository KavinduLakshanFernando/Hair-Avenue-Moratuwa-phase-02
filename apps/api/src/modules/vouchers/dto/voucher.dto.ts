import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  IsArray,
  Min,
  Max,
  IsNotEmpty,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  VoucherType,
  VoucherBenefitType,
  VoucherStatus,
  VoucherActivationMode,
  VoucherExpiryPolicy,
  PaymentMethod,
} from '@prisma/client';

export class IssuePaidVoucherPaymentDto {
  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @ApiProperty({ example: 5000, description: 'Amount paid using this method' })
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @ApiPropertyOptional({ example: 5000, description: 'Cash tendered for cash payment' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cashTendered?: number;

  @ApiPropertyOptional({ description: 'Card terminal ID' })
  @IsOptional()
  @IsUUID()
  cardTerminalId?: string;

  @ApiPropertyOptional({ description: 'Terminal slip reference or approval code' })
  @IsOptional()
  @IsString()
  cardSlipRef?: string;

  @ApiPropertyOptional({ description: 'Card Auth Code' })
  @IsOptional()
  @IsString()
  cardAuthCode?: string;

  @ApiPropertyOptional({ description: 'Card Last 4 digits' })
  @IsOptional()
  @IsString()
  cardLast4?: string;

  @ApiPropertyOptional({ description: 'Bank Account ID' })
  @IsOptional()
  @IsUUID()
  bankAccountId?: string;

  @ApiPropertyOptional({ description: 'Bank transfer deposit slip / transaction reference' })
  @IsOptional()
  @IsString()
  bankTransferRef?: string;
}

export class IssuePaidVoucherDto {
  @ApiPropertyOptional({ example: '1001', description: 'Manual serial number from preprinted voucher book. If omitted, sequential code is auto-allocated.' })
  @IsOptional()
  @IsString()
  serialNumber?: string;

  @ApiPropertyOptional({ example: '1001', description: 'Alias for serialNumber' })
  @IsOptional()
  @IsString()
  voucherCode?: string;

  @ApiProperty({ example: 10000, description: 'Face value / voucher monetary worth' })
  @IsNumber()
  @Min(1)
  faceValue!: number;

  @ApiPropertyOptional({ example: 10000, description: 'Purchase price (defaults to face value)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  purchasePrice?: number;

  @ApiPropertyOptional({ description: 'Purchaser customer ID' })
  @IsOptional()
  @IsUUID()
  purchaserCustomerId?: string;

  @ApiPropertyOptional({ description: 'Recipient customer ID' })
  @IsOptional()
  @IsUUID()
  recipientCustomerId?: string;

  @ApiPropertyOptional({ description: 'Recipient custom name if not a registered customer' })
  @IsOptional()
  @IsString()
  recipientName?: string;

  @ApiPropertyOptional({ description: 'Recipient mobile phone number' })
  @IsOptional()
  @IsString()
  recipientPhone?: string;

  @ApiPropertyOptional({
    description: 'Allowed section IDs. If omitted or empty, valid across all salon sections.',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  allowedSectionIds?: string[];

  @ApiPropertyOptional({
    example: 90,
    description: 'Validity duration in days (default from policy). Use 0 for no expiry.',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  validityDays?: number;

  @ApiPropertyOptional({
    enum: VoucherActivationMode,
    default: VoucherActivationMode.IMMEDIATE,
    description: 'IMMEDIATE or SCHEDULED',
  })
  @IsOptional()
  @IsEnum(VoucherActivationMode)
  activationMode?: VoucherActivationMode;

  @ApiPropertyOptional({ description: 'Custom activation date/time if SCHEDULED (ISO string)' })
  @IsOptional()
  @IsString()
  validFrom?: string;

  @ApiProperty({
    description: 'Payment allocations (Cash, Card, Bank Transfer, or Split combinations)',
    type: [IssuePaidVoucherPaymentDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IssuePaidVoucherPaymentDto)
  payments!: IssuePaidVoucherPaymentDto[];

  @ApiPropertyOptional({ description: 'Idempotency key for sale request' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @ApiPropertyOptional({ description: 'Operational notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class IssueFreeVoucherDto {
  @ApiPropertyOptional({ example: '1002', description: 'Manual serial number from preprinted voucher book. If omitted, sequential code is auto-allocated.' })
  @IsOptional()
  @IsString()
  serialNumber?: string;

  @ApiPropertyOptional({ example: '1002', description: 'Alias for serialNumber' })
  @IsOptional()
  @IsString()
  voucherCode?: string;

  @ApiPropertyOptional({ description: 'Customer ID receiving complimentary voucher' })
  @IsOptional()
  @IsUUID()
  recipientCustomerId?: string;

  @ApiPropertyOptional({ description: 'Recipient name' })
  @IsOptional()
  @IsString()
  recipientName?: string;

  @ApiPropertyOptional({ description: 'Recipient phone' })
  @IsOptional()
  @IsString()
  recipientPhone?: string;

  @ApiProperty({
    enum: VoucherBenefitType,
    default: VoucherBenefitType.FIXED_AMOUNT,
    description: 'FIXED_AMOUNT, PERCENTAGE, or SERVICE',
  })
  @IsEnum(VoucherBenefitType)
  benefitType!: VoucherBenefitType;

  @ApiPropertyOptional({ example: 2000, description: 'Fixed discount amount (for FIXED_AMOUNT)' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  faceValue?: number;

  @ApiPropertyOptional({ example: 20, description: 'Discount percentage (for PERCENTAGE, 1-100)' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  percentageValue?: number;

  @ApiPropertyOptional({ description: 'Entitled service ID (for SERVICE benefit)' })
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @ApiPropertyOptional({
    description: 'Allowed section IDs. If omitted or empty, valid across all salon sections.',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  allowedSectionIds?: string[];

  @ApiPropertyOptional({
    example: 90,
    description: 'Validity duration in days (default from policy). Use 0 for no expiry.',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  validityDays?: number;

  @ApiPropertyOptional({
    enum: VoucherActivationMode,
    default: VoucherActivationMode.IMMEDIATE,
  })
  @IsOptional()
  @IsEnum(VoucherActivationMode)
  activationMode?: VoucherActivationMode;

  @ApiPropertyOptional({ description: 'Custom activation date/time if SCHEDULED (ISO string)' })
  @IsOptional()
  @IsString()
  validFrom?: string;

  @ApiProperty({
    example: 'Customer Appreciation',
    description: 'Mandatory documented business reason for issuing free voucher',
  })
  @IsNotEmpty()
  @IsString()
  issueReason!: string;

  @ApiPropertyOptional({ description: 'Idempotency key' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  @ApiPropertyOptional({ description: 'Operational notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ValidateVoucherDto {
  @ApiProperty({ example: '0001', description: 'Unique 4+ digit numeric voucher code' })
  @IsNotEmpty()
  @IsString()
  voucherCode!: string;

  @ApiPropertyOptional({ description: 'Customer ID for verification' })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({ description: 'Customer phone for verification' })
  @IsOptional()
  @IsString()
  customerPhone?: string;

  @ApiPropertyOptional({ description: 'Invoice ID if validating against a specific invoice' })
  @IsOptional()
  @IsUUID()
  invoiceId?: string;

  @ApiPropertyOptional({ description: 'Eligible section ID where redemption is requested' })
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @ApiPropertyOptional({ example: 10000, description: 'Draft/Issued invoice payable amount' })
  @IsOptional()
  @IsNumber()
  invoiceAmount?: number;
}

export class CancelVoucherDto {
  @ApiProperty({ example: 'Customer requested refund / cancellation', description: 'Mandatory justification' })
  @IsNotEmpty()
  @IsString()
  reason!: string;
}

export class BlockVoucherDto {
  @ApiProperty({ example: 'Suspected duplicate entry / verification needed', description: 'Mandatory justification' })
  @IsNotEmpty()
  @IsString()
  reason!: string;
}

export class ReissueVoucherDto {
  @ApiProperty({ example: 'Client lost printed voucher slip', description: 'Mandatory justification' })
  @IsNotEmpty()
  @IsString()
  reason!: string;
}

export class UpdateVoucherPolicyDto {
  @ApiPropertyOptional({ example: 90 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  defaultValidityDays?: number;

  @ApiPropertyOptional({ example: 7 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  expiringSoonDays?: number;

  @ApiPropertyOptional({ enum: VoucherExpiryPolicy })
  @IsOptional()
  @IsEnum(VoucherExpiryPolicy)
  expiryPolicy?: VoucherExpiryPolicy;

  @ApiPropertyOptional({ example: 'Asia/Colombo' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  requireCustomerVerification?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  allowPromotionStacking?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  paidMinInvoiceEqualsFace?: boolean;
}

export class VoucherFilterDto {
  @ApiPropertyOptional({ description: 'Search by voucher code or customer name' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: VoucherType })
  @IsOptional()
  @IsEnum(VoucherType)
  type?: VoucherType;

  @ApiPropertyOptional({ enum: VoucherStatus })
  @IsOptional()
  @IsEnum(VoucherStatus)
  status?: VoucherStatus;

  @ApiPropertyOptional({ description: 'Section ID restriction' })
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @ApiPropertyOptional({ description: 'Start date filter (ISO or yyyy-MM-dd)' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End date filter (ISO or yyyy-MM-dd)' })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsNumber()
  page?: number = 1;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @IsNumber()
  limit?: number = 20;
}
