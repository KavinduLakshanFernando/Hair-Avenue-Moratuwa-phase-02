import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { CreateInvoiceLineDto } from './create-invoice-line.dto';
import { CreateInvoiceProductLineDto } from './create-invoice-product-line.dto';

export class UpdateInvoiceDraftDto {
  @ApiPropertyOptional({
    description: 'Updated customer ID or null for walk-in',
    example: 'd4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a',
    type: String,
    nullable: true,
  })
  @IsUUID()
  @IsOptional()
  customerId?: string | null;

  @ApiPropertyOptional({
    description: 'Updated cashier remarks or invoice notes',
    example: 'Client added conditioning service',
  })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Updated discount amount in LKR applied to this invoice',
    example: 500,
    type: Number,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  discountAmount?: number;

  @ApiPropertyOptional({
    description: 'Main POS billing section (default payment receiving)',
    type: String,
  })
  @IsUUID()
  @IsOptional()
  billingSectionId?: string;

  @ApiPropertyOptional({
    description: 'Updated complete list of service lines',
    type: [CreateInvoiceLineDto],
  })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceLineDto)
  lines?: CreateInvoiceLineDto[];

  @ApiPropertyOptional({
    description: 'Updated complete list of retail product lines',
    type: [CreateInvoiceProductLineDto],
  })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceProductLineDto)
  productLines?: CreateInvoiceProductLineDto[];

  @ApiPropertyOptional({
    description:
      'When false, serialized units are not RESERVED on draft save (POS Pay Now defers holds until issue). Default true.',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  reserveRetailUnits?: boolean;
}
