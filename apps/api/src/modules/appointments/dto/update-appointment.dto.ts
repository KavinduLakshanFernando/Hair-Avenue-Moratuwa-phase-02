import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { CreateAppointmentServiceLineDto } from './create-appointment.dto';

export class UpdateAppointmentDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Client requested quiet appointment session',
    description: 'Updated general notes for the appointment',
  })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({
    type: [CreateAppointmentServiceLineDto],
    nullable: true,
    description: 'Updated list of service lines and performers (if permitted prior to service commencement)',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateAppointmentServiceLineDto)
  services?: CreateAppointmentServiceLineDto[] | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Client added deep conditioning service',
    description: 'Reason for updating the appointment details',
  })
  @IsOptional()
  @IsString()
  reason?: string | null;
}

