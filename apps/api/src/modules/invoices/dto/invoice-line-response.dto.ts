import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InvoiceLineResponseDto {
  @ApiProperty({ description: 'Line item unique ID', example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d' })
  id!: string;

  @ApiProperty({ description: 'Invoice ID', example: 'f1e2d3c4-b5a6-7890-1234-56789abcdef0' })
  invoiceId!: string;

  @ApiProperty({ description: 'Service ID', example: 'e1d2c3b4-a5f6-7890-1234-56789abcdef0' })
  serviceId!: string;

  @ApiProperty({ description: 'Service code snapshot', example: 'GNT-CUT-001' })
  serviceCode!: string;

  @ApiProperty({ description: 'Service name snapshot', example: 'Classic Hair Cut' })
  serviceName!: string;

  @ApiProperty({ description: 'Section ID', example: 'd1c2b3a4-e5f6-7890-1234-56789abcdef0' })
  sectionId!: string;

  @ApiProperty({ description: 'Section code', example: 'GENTS' })
  sectionCode!: string;

  @ApiProperty({ description: 'Section name', example: 'Gents Section' })
  sectionName!: string;

  @ApiProperty({ description: 'Performing employee ID', example: 'c1b2a3d4-e5f6-7890-1234-56789abcdef0' })
  performerId!: string;

  @ApiProperty({ description: 'Performing employee name', example: 'Kasun Perera' })
  performerName!: string;

  @ApiProperty({ description: 'Performing employee code', example: 'EMP-00004' })
  performerCode!: string;

  @ApiProperty({ description: 'Unit price snapshot formatted as decimal string', example: '1500.00' })
  unitPrice!: string;

  @ApiProperty({ description: 'Quantity', example: 1 })
  quantity!: number;

  @ApiProperty({ description: 'Line total formatted as decimal string', example: '1500.00' })
  lineTotal!: string;

  @ApiPropertyOptional({ description: 'Source appointment service ID if converted from appointment', type: String, nullable: true })
  appointmentServiceId?: string | null;

  @ApiProperty({ description: 'Line sequence order in invoice', example: 1 })
  sequenceOrder!: number;

  @ApiPropertyOptional({ description: 'Line remarks or styling notes', type: String, nullable: true })
  notes?: string | null;

  @ApiProperty({ description: 'Created timestamp' })
  createdAt!: string;

  @ApiProperty({ description: 'Updated timestamp' })
  updatedAt!: string;
}
