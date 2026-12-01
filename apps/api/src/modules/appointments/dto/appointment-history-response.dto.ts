import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentChangeType } from '@prisma/client';

export class AppointmentHistoryResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174006' })
  id!: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174005' })
  appointmentId!: string;

  @ApiProperty({ enum: AppointmentChangeType, example: AppointmentChangeType.CREATED })
  changeType!: AppointmentChangeType;

  @ApiPropertyOptional({
    type: Object,
    nullable: true,
    example: { startTime: { from: '10:00', to: '11:00' } },
  })
  diff?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Client requested reschedule',
  })
  reason?: string | null;

  @ApiProperty({ example: 'Appointment rescheduled from 10:00 to 11:00' })
  actionSummary!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  changedById?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'System Administrator' })
  changedByName?: string | null;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  createdAt!: string;
}

