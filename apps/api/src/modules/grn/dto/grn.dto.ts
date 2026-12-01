import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { GrnStatus, InventoryType } from '@prisma/client';

export class CreateGrnItemDto {
  @ApiProperty({ description: 'Product ID (UUID)' })
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @ApiPropertyOptional({ enum: InventoryType, default: InventoryType.RETAIL })
  @IsEnum(InventoryType)
  @IsOptional()
  inventoryType?: InventoryType;

  @ApiProperty({ description: 'Received quantity (must be positive integer)', example: 10 })
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  quantityReceived!: number;

  @ApiProperty({ description: 'Unit purchase cost in LKR', example: 1500.0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Type(() => Number)
  unitCost!: number;

  @ApiPropertyOptional({ description: 'Manufacturer or supplier batch/lot code', example: 'LOT-2026-A1' })
  @IsString()
  @IsOptional()
  batchCode?: string;

  @ApiPropertyOptional({ description: 'Expiry date (YYYY-MM-DD)', example: '2028-12-31' })
  @IsDateString()
  @IsOptional()
  expiryDate?: string;

  @ApiPropertyOptional({ description: 'Item specific note or remarks' })
  @IsString()
  @IsOptional()
  notes?: string;
}

export class CreateGrnDto {
  @ApiProperty({ description: 'Supplier ID (UUID)' })
  @IsUUID()
  @IsNotEmpty()
  supplierId!: string;

  @ApiPropertyOptional({ description: 'Supplier bill, invoice or delivery note reference number', example: 'INV-98234' })
  @IsString()
  @IsOptional()
  supplierInvoiceNumber?: string;

  @ApiPropertyOptional({ description: 'Physical receipt date (YYYY-MM-DD)', example: '2026-11-26' })
  @IsDateString()
  @IsOptional()
  receivedDate?: string;

  @ApiPropertyOptional({ description: 'Salon branch code', default: 'MAIN' })
  @IsString()
  @IsOptional()
  branchId?: string;

  @ApiPropertyOptional({ description: 'General remarks or notes for this delivery' })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiProperty({ type: [CreateGrnItemDto], description: 'List of received line items' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateGrnItemDto)
  items!: CreateGrnItemDto[];
}

export class UpdateGrnDto {
  @ApiPropertyOptional({ description: 'Supplier ID (UUID)' })
  @IsUUID()
  @IsOptional()
  supplierId?: string;

  @ApiPropertyOptional({ description: 'Supplier bill, invoice or delivery note reference number' })
  @IsString()
  @IsOptional()
  supplierInvoiceNumber?: string;

  @ApiPropertyOptional({ description: 'Physical receipt date (YYYY-MM-DD)' })
  @IsDateString()
  @IsOptional()
  receivedDate?: string;

  @ApiPropertyOptional({ description: 'Salon branch code' })
  @IsString()
  @IsOptional()
  branchId?: string;

  @ApiPropertyOptional({ description: 'General remarks or notes' })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({ type: [CreateGrnItemDto], description: 'Updated list of line items' })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateGrnItemDto)
  items?: CreateGrnItemDto[];
}

export class ConfirmGrnDto {
  @ApiPropertyOptional({ description: 'Idempotency key to prevent double execution on network retry' })
  @IsString()
  @IsOptional()
  idempotencyKey?: string;

  @ApiPropertyOptional({
    description: 'Whether to explicitly create a matching Accounts Payable Supplier Invoice',
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  createSupplierInvoice?: boolean;

  @ApiPropertyOptional({ description: 'Supplier invoice due date if creating AP liability', example: '2026-12-26' })
  @IsDateString()
  @IsOptional()
  supplierInvoiceDueDate?: string;

  @ApiPropertyOptional({ description: 'Audit reason for confirmation' })
  @IsString()
  @IsOptional()
  reason?: string;
}

export class CancelGrnDto {
  @ApiProperty({ description: 'Reason for cancelling the draft GRN' })
  @IsString()
  @IsNotEmpty()
  reason!: string;
}

export class GrnProductBriefDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  sku!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional()
  sellingPrice?: number;

  @ApiPropertyOptional()
  categoryName?: string | null;

  @ApiPropertyOptional()
  brandName?: string | null;
}

export class GrnUnitBriefDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  unitCode!: string;

  @ApiProperty()
  unitBarcode!: string;

  @ApiPropertyOptional()
  unitSequence?: number;

  @ApiProperty()
  lifecycle!: string;

  @ApiPropertyOptional()
  sellingPrice?: number;

  @ApiPropertyOptional()
  productName?: string;

  @ApiPropertyOptional()
  sku?: string;
}

export class GrnItemResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  grnId!: string;

  @ApiProperty()
  productId!: string;

  @ApiPropertyOptional({ type: GrnProductBriefDto })
  product?: GrnProductBriefDto;

  @ApiProperty({ enum: InventoryType })
  inventoryType!: InventoryType;

  @ApiProperty()
  quantityReceived!: number;

  @ApiProperty()
  unitCost!: number;

  @ApiProperty()
  totalCost!: number;

  @ApiPropertyOptional()
  batchCode?: string | null;

  @ApiPropertyOptional()
  expiryDate?: string | null;

  @ApiPropertyOptional()
  notes?: string | null;

  @ApiPropertyOptional()
  unitCount?: number;

  @ApiPropertyOptional({ type: [GrnUnitBriefDto] })
  units?: GrnUnitBriefDto[];
}

export class GrnSupplierBriefDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  supplierCode!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional()
  phone?: string;
}

export class GrnResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  grnNumber!: string;

  @ApiProperty()
  supplierId!: string;

  @ApiPropertyOptional({ type: GrnSupplierBriefDto })
  supplier?: GrnSupplierBriefDto;

  @ApiPropertyOptional()
  supplierInvoiceNumber?: string | null;

  @ApiProperty()
  receivedDate!: string;

  @ApiProperty({ enum: GrnStatus })
  status!: GrnStatus;

  @ApiProperty()
  branchId!: string;

  @ApiProperty()
  totalAmount!: number;

  @ApiPropertyOptional()
  notes?: string | null;

  @ApiProperty()
  createdById!: string;

  @ApiPropertyOptional()
  createdByName?: string;

  @ApiPropertyOptional()
  confirmedById?: string | null;

  @ApiPropertyOptional()
  confirmedByName?: string;

  @ApiPropertyOptional()
  confirmedAt?: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiProperty({ type: [GrnItemResponseDto] })
  items!: GrnItemResponseDto[];

  @ApiPropertyOptional()
  totalSerializedUnits?: number;

  @ApiPropertyOptional({ type: [GrnUnitBriefDto] })
  units?: GrnUnitBriefDto[];

  @ApiPropertyOptional()
  supplierInvoiceId?: string | null;
}

export class PaginatedGrnResponseDto {
  @ApiProperty({ type: [GrnResponseDto] })
  items!: GrnResponseDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;
}
