import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DesignationSummaryDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'Hairdresser' })
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Salon stylist providing haircuts and styling' })
  description!: string | null;

  @ApiProperty({ example: true })
  canPerformServices!: boolean;

  @ApiProperty({ example: true })
  isActive!: boolean;
}

export class LinkedUserAccountSummaryDto {
  @ApiProperty({ example: 'c1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 'kamal_p' })
  username!: string;

  @ApiProperty({ example: 'kamal@hairavenue.local' })
  email!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;
}

export class EmployeeAssignedSectionDto {
  @ApiProperty({ example: 's1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class EmployeeIssuedSalesPerformanceDto {
  @ApiProperty({
    example: 42,
    description: 'Count of invoice lines on ISSUED (non-void) invoices where this employee is performer',
  })
  issuedLineCount!: number;

  @ApiProperty({
    example: '125500.00',
    description: 'Sum of line totals (LKR) for those lines',
  })
  issuedSalesTotal!: string;
}

export class EmployeeResponseDto {
  @ApiProperty({ example: 'e1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 'EMP-001' })
  employeeCode!: string;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 101 })
  memberNo!: number | null;

  @ApiProperty({ example: 'Kamal Perera' })
  fullName!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'K. Kamal Perera' })
  nameWithInitials!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Kamal' })
  displayName!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '199012345678' })
  nic!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '+94771234567' })
  phone!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'kamal.p@hairavenue.local' })
  email!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '123 Galle Road, Colombo 03' })
  address!: string | null;

  @ApiProperty({ example: '2026-01-15T00:00:00.000Z' })
  joinDate!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2026-10-31T00:00:00.000Z' })
  exitDate!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '550e8400-e29b-41d4-a716-446655440000' })
  designationId!: string | null;

  @ApiPropertyOptional({ type: DesignationSummaryDto, nullable: true })
  designation!: DesignationSummaryDto | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: false, description: 'True if profile is missing phone, designation, or assigned sections' })
  isIncomplete!: boolean;

  @ApiProperty({ example: ['GENTS', 'LADIES'], type: [String] })
  assignedSections!: string[];

  @ApiPropertyOptional({ type: [EmployeeAssignedSectionDto] })
  assignedSectionDetails?: EmployeeAssignedSectionDto[];

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Certified color specialist' })
  notes!: string | null;

  @ApiPropertyOptional({ type: LinkedUserAccountSummaryDto, nullable: true })
  linkedUserAccount!: LinkedUserAccountSummaryDto | null;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  updatedAt!: string;

  @ApiPropertyOptional({
    type: EmployeeIssuedSalesPerformanceDto,
    description: 'Aggregated sales on issued invoice lines where this employee is the performer',
  })
  issuedSalesPerformance?: EmployeeIssuedSalesPerformanceDto;
}

export class DesignationHistoryItemDto {
  @ApiProperty({ example: 'h1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ type: DesignationSummaryDto })
  designation!: DesignationSummaryDto;

  @ApiPropertyOptional({ type: DesignationSummaryDto, nullable: true })
  previousDesignation!: DesignationSummaryDto | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'admin-uuid' })
  changedById!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Promoted to Senior Hairdresser' })
  reason!: string | null;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  effectiveDate!: string;

  @ApiProperty({ example: '2026-01-15T10:00:00.000Z' })
  createdAt!: string;
}

export class EmployeeDetailResponseDto extends EmployeeResponseDto {
  @ApiProperty({ type: [DesignationHistoryItemDto] })
  designationHistory!: DesignationHistoryItemDto[];
}

export class PaginatedEmployeesResponseDto {
  @ApiProperty({ type: [EmployeeResponseDto] })
  items!: EmployeeResponseDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 5 })
  totalPages!: number;
}
