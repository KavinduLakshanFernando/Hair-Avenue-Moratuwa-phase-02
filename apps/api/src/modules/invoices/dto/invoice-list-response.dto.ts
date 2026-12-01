import { ApiProperty } from '@nestjs/swagger';
import { InvoiceResponseDto } from './invoice-response.dto';

export class InvoiceListResponseDto {
  @ApiProperty({ description: 'List of invoices matching filter criteria', type: [InvoiceResponseDto] })
  items!: InvoiceResponseDto[];

  @ApiProperty({ description: 'Total count of invoices matching filter', example: 42 })
  total!: number;

  @ApiProperty({ description: 'Current page number', example: 1 })
  page!: number;

  @ApiProperty({ description: 'Page record limit', example: 20 })
  limit!: number;

  @ApiProperty({ description: 'Total number of pages', example: 3 })
  totalPages!: number;
}

