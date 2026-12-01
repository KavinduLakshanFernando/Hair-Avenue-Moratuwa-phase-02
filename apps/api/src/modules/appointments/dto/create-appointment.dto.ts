import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateAppointmentServiceLineDto {
  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'UUID of the salon service',
  })
  @IsUUID()
  @IsNotEmpty()
  serviceId!: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174001',
    description: 'UUID of the eligible performing employee (hairdresser)',
  })
  @IsUUID()
  @IsNotEmpty()
  performerId!: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 45,
    description: 'Estimated service duration in minutes (overrides catalog duration if provided)',
  })
  @IsOptional()
  @IsInt()
  @Min(5)
  durationMinutes?: number | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Customer prefers organic hair oil treatment',
    description: 'Specific notes for this service line',
  })
  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class CreateAppointmentDto {
  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174002',
    description: 'UUID of the customer',
  })
  @IsUUID()
  @IsNotEmpty()
  customerId!: string;

  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174003',
    description: 'UUID of the business section (Gents, Ladies, Weddings)',
  })
  @IsUUID()
  @IsNotEmpty()
  sectionId!: string;

  @ApiProperty({
    example: '2026-11-10',
    description: 'Date of appointment (YYYY-MM-DD)',
  })
  @IsNotEmpty()
  @IsDateString()
  appointmentDate!: string;

  @ApiProperty({
    example: '2026-11-10T10:00:00.000Z',
    description: 'Scheduled start timestamp in ISO 8601 format',
  })
  @IsNotEmpty()
  @IsDateString()
  startTime!: string;

  @ApiProperty({
    type: [CreateAppointmentServiceLineDto],
    description: 'List of booked salon service lines with assigned performers',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateAppointmentServiceLineDto)
  services!: CreateAppointmentServiceLineDto[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'VIP bridal consultation client',
    description: 'General appointment notes or special instructions',
  })
  @IsOptional()
  @IsString()
  notes?: string | null;
}

