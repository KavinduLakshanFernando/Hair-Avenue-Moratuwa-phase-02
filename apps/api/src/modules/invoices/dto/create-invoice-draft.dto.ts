import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, IsUUID, Min, ValidateNested } from 'class-validator';
import { CreateInvoiceLineDto } from './create-invoice-line.dto';
import { CreateInvoiceProductLineDto } from './create-invoice-product-line.dto';

export class CreateInvoiceDraftDto {
  @ApiPropertyOptional({
    description: 'Optional ID of registered customer. Omit or null for walk-in / anonymous customer.',
    example: 'd4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a',
    type: String,
    nullable: true,
  })
  @IsUUID()
  @IsOptional()
  customerId?: string | null;

  @ApiPropertyOptional({
    description: 'Optional source appointment ID when draft is linked to a booked appointment',
    example: 'e5f6a7b8-c9d0-1e2f-3a4b-5c6d7e8f9a0b',
    type: String,
    nullable: true,
  })
  @IsUUID()
  @IsOptional()
  appointmentId?: string | null;

  @ApiPropertyOptional({
    description: 'Optional cashier remarks or invoice notes',
    example: 'Walk-in client for wedding prep',
  })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Optional discount amount in LKR applied to this invoice',
    example: 500,
    type: Number,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  @Type(() => Number)
  discountAmount?: number;

  @ApiPropertyOptional({
    description:
      'Main POS billing section (default payment receiving). Required for combined Gents/Ladies carts.',
    type: String,
  })
  @IsUUID()
  @IsOptional()
  billingSectionId?: string;

  @ApiProperty({
    description: 'Salon service lines (at least one service or product line required overall)',
    type: [CreateInvoiceLineDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceLineDto)
  lines!: CreateInvoiceLineDto[];

  @ApiPropertyOptional({
    description: 'Retail product SKU lines to include on the same invoice',
    type: [CreateInvoiceProductLineDto],
  })
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceProductLineDto)
  productLines?: CreateInvoiceProductLineDto[];

  @ApiPropertyOptional({
    description:
      'When false, serialized units are not RESERVED on draft create (POS Pay Now defers holds until issue). Default true.',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  reserveRetailUnits?: boolean;
}
