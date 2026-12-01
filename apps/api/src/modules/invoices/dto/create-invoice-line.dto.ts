import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateInvoiceLineDto {
  @ApiProperty({
    description: 'Unique identifier of the salon service',
    example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  @IsUUID()
  @IsNotEmpty()
  serviceId!: string;

  @ApiProperty({
    description: 'Unique identifier of the performing hairdresser/stylist employee',
    example: 'b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e',
  })
  @IsUUID()
  @IsNotEmpty()
  performerId!: string;

  @ApiProperty({
    description: 'Service quantity (must be an integer >= 1)',
    example: 1,
    default: 1,
  })
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiPropertyOptional({
    description: 'Optional line-level remarks or client styling notes',
    example: 'Client requested extra conditioning treatment',
  })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({
    description: 'Optional reference to source AppointmentService when converted from appointment',
    example: 'c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f',
  })
  @IsUUID()
  @IsOptional()
  appointmentServiceId?: string;

  @ApiPropertyOptional({
    description: 'Optional unit price override at billing time (defaults to active catalog price when omitted)',
    example: 3000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPrice?: number;
}

