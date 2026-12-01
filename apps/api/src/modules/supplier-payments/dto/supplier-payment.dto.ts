import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SupplierPaymentMethod, SupplierPaymentStatus } from '@prisma/client';

export class PaymentAllocationItemDto {
  @ApiProperty({ description: 'Supplier Invoice UUID' })
  @IsUUID()
  invoiceId!: string;

  @ApiProperty({ example: 25000, description: 'Amount allocated to this invoice' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Type(() => Number)
  allocatedAmount!: number;
}

export class CreateSupplierPaymentDto {
  @ApiProperty({ description: 'Supplier UUID' })
  @IsUUID()
  supplierId!: string;

  @ApiProperty({ example: '2026-11-25T14:30:00.000Z', description: 'Payment date/time' })
  @IsDateString()
  paymentDate!: string;

  @ApiProperty({ enum: SupplierPaymentMethod, example: SupplierPaymentMethod.BANK_TRANSFER })
  @IsEnum(SupplierPaymentMethod)
  paymentMethod!: SupplierPaymentMethod;

  @ApiProperty({ example: 50000, description: 'Total payment disbursement amount in LKR' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Type(() => Number)
  amount!: number;

  @ApiPropertyOptional({ description: 'Bank Account UUID (required for BANK_TRANSFER, optional for CHEQUE)' })
  @IsOptional()
  @IsUUID()
  bankAccountId?: string;

  @ApiPropertyOptional({ example: 'TXN-COMB-98124', description: 'Bank transaction or EFT transfer reference' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  referenceNumber?: string;

  @ApiPropertyOptional({ example: 'CHQ-004521', description: 'Cheque number (required for CHEQUE)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  chequeNumber?: string;

  @ApiPropertyOptional({ example: 'Commercial Bank of Ceylon', description: 'Issuing bank for cheque' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  chequeBankName?: string;

  @ApiPropertyOptional({ example: '2026-12-10', description: 'Cheque post-dated maturity / due date' })
  @IsOptional()
  @IsDateString()
  chequeDueDate?: string;

  @ApiPropertyOptional({ example: 'Settlement for November hair dye supplies' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ type: [PaymentAllocationItemDto], description: 'List of invoice allocations' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PaymentAllocationItemDto)
  allocations!: PaymentAllocationItemDto[];
}

export class ManageChequeDto {
  @ApiProperty({ enum: ['CLEAR', 'BOUNCE'], example: 'CLEAR' })
  @IsIn(['CLEAR', 'BOUNCE'])
  action!: 'CLEAR' | 'BOUNCE';

  @ApiPropertyOptional({ example: 'Insufficient funds / account closed', description: 'Mandatory reason if action is BOUNCE' })
  @IsOptional()
  @IsString()
  bounceReason?: string;
}

export class SupplierPaymentQueryDto {
  @ApiPropertyOptional({ description: 'Filter by Supplier UUID' })
  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @ApiPropertyOptional({ enum: SupplierPaymentMethod })
  @IsOptional()
  @IsEnum(SupplierPaymentMethod)
  paymentMethod?: SupplierPaymentMethod;

  @ApiPropertyOptional({ enum: SupplierPaymentStatus })
  @IsOptional()
  @IsEnum(SupplierPaymentStatus)
  status?: SupplierPaymentStatus;

  @ApiPropertyOptional({ description: 'Filter from payment date' })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({ description: 'Filter to payment date' })
  @IsOptional()
  @IsDateString()
  toDate?: string;
}

export class PaymentAllocationResponseDto {
  @ApiProperty({ example: 'a1b2c3d4-...' })
  id!: string;

  @ApiProperty({ example: 'inv-uuid-...' })
  invoiceId!: string;

  @ApiProperty({ example: 'SINV-00001' })
  referenceCode!: string;

  @ApiProperty({ example: 'INV-LOR-9821' })
  invoiceNumber!: string;

  @ApiProperty({ example: 25000 })
  allocatedAmount!: number;
}

export class SupplierPaymentResponseDto {
  @ApiProperty({ example: 'p1q2r3s4-...' })
  id!: string;

  @ApiProperty({ example: 'b8d4f400-...' })
  supplierId!: string;

  @ApiProperty({ example: 'SUP-00001' })
  supplierCode!: string;

  @ApiProperty({ example: 'L’Oréal Professional Sri Lanka' })
  supplierName!: string;

  @ApiProperty({ example: 'SPAY-00001' })
  paymentCode!: string;

  @ApiProperty({ example: '2026-11-25T14:30:00.000Z' })
  paymentDate!: string;

  @ApiProperty({ enum: SupplierPaymentMethod, example: SupplierPaymentMethod.BANK_TRANSFER })
  paymentMethod!: SupplierPaymentMethod;

  @ApiProperty({ example: 50000 })
  amount!: number;

  @ApiProperty({ enum: SupplierPaymentStatus, example: SupplierPaymentStatus.CONFIRMED })
  status!: SupplierPaymentStatus;

  @ApiPropertyOptional({ example: 'TXN-COMB-98124' })
  referenceNumber?: string | null;

  @ApiPropertyOptional({ example: 'b1a2n3k4-...' })
  bankAccountId?: string | null;

  @ApiPropertyOptional({ example: 'Commercial Bank - Main (•••• 5678)' })
  bankAccountAlias?: string | null;

  @ApiPropertyOptional({ example: 'sess-uuid-...' })
  cashDrawerSessionId?: string | null;

  @ApiPropertyOptional({ example: 'CDM-00012' })
  cashDrawerMovementNumber?: string | null;

  @ApiPropertyOptional({ example: 'CHQ-004521' })
  chequeNumber?: string | null;

  @ApiPropertyOptional({ example: 'Commercial Bank' })
  chequeBankName?: string | null;

  @ApiPropertyOptional({ example: '2026-12-10' })
  chequeDueDate?: string | null;

  @ApiPropertyOptional({ example: '2026-11-26T10:00:00.000Z' })
  clearedAt?: string | null;

  @ApiPropertyOptional({ example: '2026-11-26T10:00:00.000Z' })
  bouncedAt?: string | null;

  @ApiPropertyOptional({ example: 'Drawer signature mismatch' })
  bounceReason?: string | null;

  @ApiPropertyOptional({ example: 'Payment notes' })
  notes?: string | null;

  @ApiProperty({ type: [PaymentAllocationResponseDto] })
  allocations!: PaymentAllocationResponseDto[];

  @ApiProperty({ example: '2026-11-25T14:30:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-25T14:30:00.000Z' })
  updatedAt!: string;
}
