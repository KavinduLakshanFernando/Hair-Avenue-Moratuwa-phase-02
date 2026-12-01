import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentStatus } from '@prisma/client';

export class AppointmentCustomerSummaryDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id!: string;

  @ApiProperty({ example: 'CUST-00001' })
  customerCode!: string;

  @ApiProperty({ example: 'Kamal Silva' })
  fullName!: string;

  @ApiProperty({ example: '0771234567' })
  mobileNumber!: string;

  @ApiProperty({ example: '+94771234567' })
  normalizedMobileNumber!: string;
}

export class AppointmentSectionSummaryDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174001' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class AppointmentServiceLineResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174002' })
  id!: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174003' })
  serviceId!: string;

  @ApiProperty({ example: 'Hair Cut & Styling' })
  serviceName!: string;

  @ApiProperty({ example: 'SRV-GENT-001' })
  serviceCode!: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174004' })
  performerId!: string;

  @ApiProperty({ example: 'Nimal Perera' })
  performerName!: string;

  @ApiProperty({ example: '1500.00' })
  price!: string;

  @ApiProperty({ example: 45 })
  durationMinutes!: number;

  @ApiProperty({ example: '2026-11-10T10:00:00.000Z' })
  startTime!: string;

  @ApiProperty({ example: '2026-11-10T10:45:00.000Z' })
  endTime!: string;

  @ApiProperty({ example: 1 })
  sequenceOrder!: number;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Beard trim included' })
  notes?: string | null;
}

export class AppointmentResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174005' })
  id!: string;

  @ApiProperty({ example: 'APT-00001' })
  appointmentNumber!: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  customerId!: string;

  @ApiProperty({ type: AppointmentCustomerSummaryDto })
  customer!: AppointmentCustomerSummaryDto;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174001' })
  sectionId!: string;

  @ApiProperty({ type: AppointmentSectionSummaryDto })
  section!: AppointmentSectionSummaryDto;

  @ApiProperty({ example: '2026-11-10' })
  appointmentDate!: string;

  @ApiProperty({ example: '2026-11-10T10:00:00.000Z' })
  startTime!: string;

  @ApiProperty({ example: '2026-11-10T11:30:00.000Z' })
  endTime!: string;

  @ApiProperty({ example: 90 })
  totalDurationMinutes!: number;

  @ApiProperty({ enum: AppointmentStatus, example: AppointmentStatus.BOOKED })
  status!: AppointmentStatus;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'VIP Customer' })
  notes?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: null })
  cancellationReason?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  createdById?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  updatedById?: string | null;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-06T10:00:00.000Z' })
  updatedAt!: string;

  @ApiProperty({ type: [AppointmentServiceLineResponseDto] })
  services!: AppointmentServiceLineResponseDto[];
}

export class PaginatedAppointmentsResponseDto {
  @ApiProperty({ type: [AppointmentResponseDto] })
  items!: AppointmentResponseDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;
}

