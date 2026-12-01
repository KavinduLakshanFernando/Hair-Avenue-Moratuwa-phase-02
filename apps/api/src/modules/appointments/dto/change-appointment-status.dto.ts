import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentStatus } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ChangeAppointmentStatusDto {
  @ApiProperty({
    enum: AppointmentStatus,
    example: AppointmentStatus.CONFIRMED,
    description: 'Target lifecycle status for the appointment',
  })
  @IsNotEmpty()
  @IsEnum(AppointmentStatus)
  status!: AppointmentStatus;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Customer confirmed via phone call',
    description: 'Optional operational reason or note for status transition',
  })
  @IsOptional()
  @IsString()
  reason?: string | null;
}

