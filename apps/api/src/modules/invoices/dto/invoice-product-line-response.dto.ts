import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InvoiceProductLineResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  invoiceId!: string;

  @ApiProperty()
  productId!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  retailInventoryUnitId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  unitBarcode?: string | null;

  @ApiProperty()
  productSku!: string;

  @ApiProperty()
  productName!: string;

  @ApiProperty({ example: '1500.00' })
  unitPrice!: string;

  @ApiProperty()
  quantity!: number;

  @ApiProperty({ example: '3000.00' })
  lineTotal!: string;

  @ApiProperty()
  sequenceOrder!: number;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}