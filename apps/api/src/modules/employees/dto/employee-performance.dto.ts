import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class PaymentMethodMixDto {
  @ApiProperty({ example: 55 })
  cashPercent!: number;

  @ApiProperty({ example: 30 })
  cardPercent!: number;

  @ApiProperty({ example: 15 })
  bankTransferPercent!: number;
}

export class CustomerTypeMixDto {
  @ApiProperty({ example: 40 })
  appointmentPercent!: number;

  @ApiProperty({ example: 60 })
  walkInPercent!: number;
}

export class PerformanceAttendanceDto {
  @ApiProperty({ enum: ['NOT_TRACKED'] })
  status!: 'NOT_TRACKED';

  @ApiPropertyOptional()
  checkIn?: string | null;

  @ApiPropertyOptional()
  checkOut?: string | null;
}

export class EmployeePerformanceDailyQueryDto {
  @ApiProperty({ description: 'Business date (Asia/Colombo) YYYY-MM-DD', example: '2026-11-17' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;
}

export class DailyPerformanceSummaryDto {
  @ApiProperty({ example: 63 })
  invoiceCount!: number;

  @ApiProperty({ example: 420 })
  invoiceLineCount!: number;

  @ApiProperty({ example: '88400.00' })
  invoiceSalesTotal!: string;

  @ApiProperty({ example: 0 })
  advanceCount!: number;

  @ApiProperty({ example: '0.00' })
  advanceTotal!: string;

  @ApiProperty({ example: false })
  advancesModuleAvailable!: boolean;

  @ApiProperty({ example: false })
  attendanceModuleAvailable!: boolean;
}

export class EmployeePerformanceRowDto {
  @ApiProperty()
  employeeId!: string;

  @ApiProperty()
  employeeCode!: string;

  @ApiProperty()
  fullName!: string;

  @ApiPropertyOptional()
  displayName?: string | null;

  @ApiPropertyOptional()
  designationName?: string | null;

  @ApiProperty({ example: 8 })
  invoiceLineCount!: number;

  @ApiProperty({ example: 12 })
  invoiceCount!: number;

  @ApiProperty({ example: '20700.00' })
  invoiceSalesTotal!: string;

  @ApiProperty({ type: PaymentMethodMixDto })
  paymentMix!: PaymentMethodMixDto;

  @ApiProperty({ type: CustomerTypeMixDto })
  customerTypeMix!: CustomerTypeMixDto;

  @ApiProperty({ type: PerformanceAttendanceDto })
  attendance!: PerformanceAttendanceDto;

  @ApiProperty({ example: 0 })
  advanceCount!: number;

  @ApiProperty({ example: '0.00' })
  advanceTotal!: string;
}

export class DailyEmployeePerformanceResponseDto {
  @ApiProperty({ example: '2026-11-17' })
  date!: string;

  @ApiProperty()
  rangeStart!: string;

  @ApiProperty()
  rangeEnd!: string;

  @ApiProperty({ type: DailyPerformanceSummaryDto })
  summary!: DailyPerformanceSummaryDto;

  @ApiProperty({ type: [EmployeePerformanceRowDto] })
  employees!: EmployeePerformanceRowDto[];
}

export enum EmployeePerformancePeriodMode {
  DAY = 'DAY',
  MONTH = 'MONTH',
}

export class EmployeePerformanceDetailQueryDto {
  @ApiPropertyOptional({ enum: EmployeePerformancePeriodMode, default: EmployeePerformancePeriodMode.MONTH })
  @IsOptional()
  @IsEnum(EmployeePerformancePeriodMode)
  mode: EmployeePerformancePeriodMode = EmployeePerformancePeriodMode.MONTH;

  @ApiPropertyOptional({ description: 'Required when mode=DAY', example: '2026-11-18' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;

  @ApiPropertyOptional({ description: 'Required when mode=MONTH', example: 2026 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional({ description: 'Required when mode=MONTH', example: 11 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;
}

export class EmployeePerformanceDetailSummaryDto {
  @ApiProperty()
  invoiceSalesTotal!: string;

  @ApiProperty()
  invoiceCount!: number;

  @ApiProperty()
  invoiceLineCount!: number;

  @ApiProperty()
  advanceTotal!: string;

  @ApiProperty()
  advanceCount!: number;

  @ApiProperty()
  advancesModuleAvailable!: boolean;

  @ApiProperty()
  attendanceModuleAvailable!: boolean;

  @ApiProperty({ type: PerformanceAttendanceDto })
  attendanceSummary!: PerformanceAttendanceDto;
}

export class EmployeePerformanceDayRowDto {
  @ApiProperty({ example: '2026-11-18' })
  date!: string;

  @ApiProperty()
  invoiceLineCount!: number;

  @ApiProperty()
  invoiceCount!: number;

  @ApiProperty()
  invoiceSalesTotal!: string;

  @ApiProperty({ type: PaymentMethodMixDto })
  paymentMix!: PaymentMethodMixDto;

  @ApiProperty({ type: CustomerTypeMixDto })
  customerTypeMix!: CustomerTypeMixDto;

  @ApiProperty({ type: PerformanceAttendanceDto })
  attendance!: PerformanceAttendanceDto;

  @ApiProperty()
  advanceCount!: number;

  @ApiProperty()
  advanceTotal!: string;
}

export class EmployeePerformanceDetailResponseDto {
  @ApiProperty()
  employeeId!: string;

  @ApiProperty()
  employeeCode!: string;

  @ApiProperty()
  fullName!: string;

  @ApiPropertyOptional()
  displayName?: string | null;

  @ApiProperty({ enum: EmployeePerformancePeriodMode })
  mode!: EmployeePerformancePeriodMode;

  @ApiProperty({ example: 'November 2026' })
  periodLabel!: string;

  @ApiProperty()
  rangeStart!: string;

  @ApiProperty()
  rangeEnd!: string;

  @ApiProperty({ type: EmployeePerformanceDetailSummaryDto })
  summary!: EmployeePerformanceDetailSummaryDto;

  @ApiProperty({ type: [EmployeePerformanceDayRowDto] })
  days!: EmployeePerformanceDayRowDto[];
}