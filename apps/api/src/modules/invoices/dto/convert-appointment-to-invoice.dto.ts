import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ConvertAppointmentToInvoiceDto {
  @ApiPropertyOptional({
    description: 'Optional cashier notes for the draft invoice generated from this appointment',
    example: 'Converted from Appointment APT-00042',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}

