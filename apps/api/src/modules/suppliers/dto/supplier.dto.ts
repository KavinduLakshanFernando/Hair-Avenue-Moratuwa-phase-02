import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SupplierStatus } from '@prisma/client';

export class CreateSupplierDto {
  @ApiProperty({ example: 'L’Oréal Professional Sri Lanka', maxLength: 150 })
  @IsString()
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ example: 'Saman Kumara', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactPerson?: string;

  @ApiProperty({ example: '0771234567', maxLength: 30 })
  @IsString()
  @Matches(/^(\+?[0-9\s\-().]{7,25})$/, {
    message: 'Phone number must contain only numerical digits and valid phone formatting.',
  })
  @MaxLength(30)
  phone!: string;

  @ApiPropertyOptional({ example: 'orders@loreal.lk', maxLength: 120 })
  @IsOptional()
  @IsEmail()
  @MaxLength(120)
  email?: string;

  @ApiPropertyOptional({ example: 'No 45, Galle Road, Colombo 03' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'PV12345678 / VAT-987654321', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  taxNumber?: string;

  @ApiPropertyOptional({ example: 30, default: 30, description: 'Credit period in days' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  creditPeriodDays?: number = 30;

  @ApiPropertyOptional({ example: 500000, description: 'Maximum credit limit in LKR' })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  creditLimit?: number;

  @ApiPropertyOptional({ example: 'Commercial Bank', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bankName?: string;

  @ApiPropertyOptional({ example: 'Kollupitiya', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bankBranch?: string;

  @ApiPropertyOptional({ example: '1000123456', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  accountNumber?: string;

  @ApiPropertyOptional({ example: 'L’Oreal Lanka (Pvt) Ltd', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  accountName?: string;

  @ApiPropertyOptional({ example: 'Key shampoo and serum supplier' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateSupplierDto {
  @ApiPropertyOptional({ example: 'L’Oréal Professional Sri Lanka', maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ example: 'Saman Kumara', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactPerson?: string;

  @ApiPropertyOptional({ example: '0771234567', maxLength: 30 })
  @IsOptional()
  @IsString()
  @Matches(/^(\+?[0-9\s\-().]{7,25})$/, {
    message: 'Phone number must contain only numerical digits and valid phone formatting.',
  })
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ example: 'orders@loreal.lk', maxLength: 120 })
  @IsOptional()
  @IsEmail()
  @MaxLength(120)
  email?: string;

  @ApiPropertyOptional({ example: 'No 45, Galle Road, Colombo 03' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'PV12345678 / VAT-987654321', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  taxNumber?: string;

  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  creditPeriodDays?: number;

  @ApiPropertyOptional({ example: 500000 })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  @Type(() => Number)
  creditLimit?: number;

  @ApiPropertyOptional({ example: 'Commercial Bank' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bankName?: string;

  @ApiPropertyOptional({ example: 'Kollupitiya' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bankBranch?: string;

  @ApiPropertyOptional({ example: '1000123456' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  accountNumber?: string;

  @ApiPropertyOptional({ example: 'L’Oreal Lanka (Pvt) Ltd' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  accountName?: string;

  @ApiPropertyOptional({ example: 'Updated supplier terms' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ enum: SupplierStatus })
  @IsOptional()
  @IsEnum(SupplierStatus)
  status?: SupplierStatus;
}

export class SupplierQueryDto {
  @ApiPropertyOptional({ description: 'Search by name, code, contact person, or phone' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: SupplierStatus })
  @IsOptional()
  @IsEnum(SupplierStatus)
  status?: SupplierStatus;
}

export class SupplierResponseDto {
  @ApiProperty({ example: 'b8d4f400-349f-4318-8f85-058b76ce836a' })
  id!: string;

  @ApiProperty({ example: 'SUP-00001' })
  supplierCode!: string;

  @ApiProperty({ example: 'L’Oréal Professional Sri Lanka' })
  name!: string;

  @ApiPropertyOptional({ example: 'Saman Kumara' })
  contactPerson?: string | null;

  @ApiProperty({ example: '0771234567' })
  phone!: string;

  @ApiPropertyOptional({ example: 'orders@loreal.lk' })
  email?: string | null;

  @ApiPropertyOptional({ example: 'No 45, Galle Road, Colombo 03' })
  address?: string | null;

  @ApiPropertyOptional({ example: 'PV12345678' })
  taxNumber?: string | null;

  @ApiProperty({ example: 30 })
  creditPeriodDays!: number;

  @ApiPropertyOptional({ example: 500000 })
  creditLimit?: number | null;

  @ApiPropertyOptional({ example: 'Commercial Bank' })
  bankName?: string | null;

  @ApiPropertyOptional({ example: 'Kollupitiya' })
  bankBranch?: string | null;

  @ApiPropertyOptional({ example: '1000123456' })
  accountNumber?: string | null;

  @ApiPropertyOptional({ example: 'L’Oreal Lanka (Pvt) Ltd' })
  accountName?: string | null;

  @ApiProperty({ enum: SupplierStatus, example: SupplierStatus.ACTIVE })
  status!: SupplierStatus;

  @ApiPropertyOptional({ example: 'Key supplier' })
  notes?: string | null;

  @ApiProperty({ example: 250000 })
  totalInvoicedAmount!: number;

  @ApiProperty({ example: 100000 })
  totalPaidAmount!: number;

  @ApiProperty({ example: 150000 })
  totalOutstandingAmount!: number;

  @ApiProperty({ example: 5 })
  invoiceCount!: number;

  @ApiProperty({ example: '2026-11-25T15:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-25T15:00:00.000Z' })
  updatedAt!: string;
}

export class StatementItemDto {
  @ApiProperty({ example: '2026-11-20T00:00:00.000Z' })
  date!: string;

  @ApiProperty({ enum: ['INVOICE', 'PAYMENT'] })
  type!: 'INVOICE' | 'PAYMENT';

  @ApiProperty({ example: 'SINV-00001' })
  referenceCode!: string;

  @ApiPropertyOptional({ example: 'INV-LOR-9821' })
  externalReference?: string | null;

  @ApiPropertyOptional({ example: 'Cheque #CHQ-0012' })
  details?: string | null;

  @ApiProperty({ example: 50000 })
  debit!: number; // Increases liability (Invoice)

  @ApiProperty({ example: 0 })
  credit!: number; // Reduces liability (Payment)

  @ApiProperty({ example: 50000 })
  runningBalance!: number;
}

export class SupplierStatementDto {
  @ApiProperty()
  supplier!: SupplierResponseDto;

  @ApiProperty({ example: 250000 })
  totalInvoiced!: number;

  @ApiProperty({ example: 100000 })
  totalPaid!: number;

  @ApiProperty({ example: 150000 })
  currentOutstanding!: number;

  @ApiProperty({ type: [StatementItemDto] })
  items!: StatementItemDto[];
}
