import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class RescheduleAppointmentDto {
  @ApiProperty({
    example: '2026-11-12T14:30:00.000Z',
    description: 'New scheduled start timestamp in ISO 8601 format',
  })
  @IsNotEmpty()
  @IsDateString()
  newStartTime!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '2026-11-12',
    description: 'Optional appointment date string (derived from newStartTime if omitted)',
  })
  @IsOptional()
  @IsDateString()
  newAppointmentDate?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Client requested reschedule due to flight delay',
    description: 'Reason for rescheduling the appointment',
  })
  @IsOptional()
  @IsString()
  reason?: string | null;
}

