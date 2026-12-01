import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export enum ImportAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  SKIP = 'SKIP',
}

export class BulkEmployeeRowDto {
  @ApiProperty({ description: 'Row index in uploaded file (1-based)', example: 1 })
  @IsInt()
  rowIndex!: number;

  @ApiPropertyOptional({ description: 'Legacy member number', example: 101 })
  @IsOptional()
  @IsInt()
  memberNo?: number;

  @ApiProperty({ description: 'Full name of employee', example: 'Kamal Perera' })
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  fullName!: string;

  @ApiPropertyOptional({ description: 'Name in initials', example: 'K. Kamal Perera' })
  @IsOptional()
  @IsString()
  nameWithInitials?: string;

  @ApiPropertyOptional({ description: 'Short display name for POS and receipts', example: 'Kamal' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional({ description: 'National Identity Card (NIC)', example: '199012345678' })
  @IsOptional()
  @IsString()
  nic?: string;

  @ApiPropertyOptional({ description: 'Phone number', example: '+94771234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Email address', example: 'kamal.p@hairavenue.local' })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({ description: 'Raw join date string or ISO date', example: '2022-01-15' })
  @IsOptional()
  @IsString()
  joinDate?: string;

  @ApiPropertyOptional({ description: 'Raw exit date string or ISO date', example: '2024-05-30' })
  @IsOptional()
  @IsString()
  exitDate?: string;

  @ApiPropertyOptional({ description: 'Job designation name or UUID', example: 'Hairdresser' })
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiPropertyOptional({ description: 'Assigned business section code(s)', example: ['GENTS'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  assignedSections?: string[];

  @ApiPropertyOptional({ description: 'Residential address', example: '123 Galle Road' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'Administrative notes', example: 'Imported from legacy records' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class BulkEmployeeValidateDto {
  @ApiPropertyOptional({
    description: 'DateFormat hint for ambiguous dates: "YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY"',
    example: 'DD/MM/YYYY',
  })
  @IsOptional()
  @IsString()
  dateFormat?: string;

  @ApiProperty({
    type: [BulkEmployeeRowDto],
    description: 'Array of employee rows parsed from CSV or Excel file',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkEmployeeRowDto)
  rows!: BulkEmployeeRowDto[];
}

export class BulkEmployeeImportDto {
  @ApiPropertyOptional({
    description: 'DateFormat hint for ambiguous dates',
    example: 'DD/MM/YYYY',
  })
  @IsOptional()
  @IsString()
  dateFormat?: string;

  @ApiPropertyOptional({
    description: 'Whether to update existing employees matched by legacy Member No or NIC',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  updateExisting?: boolean = true;

  @ApiProperty({
    type: [BulkEmployeeRowDto],
    description: 'Array of employee rows to import',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkEmployeeRowDto)
  rows!: BulkEmployeeRowDto[];
}

export interface EmployeeRowValidationResult {
  rowIndex: number;
  memberNo?: number;
  fullName: string;
  nameWithInitials?: string;
  displayName?: string;
  nic?: string;
  phone?: string;
  email?: string;
  joinDate?: string; // Resolved ISO string
  exitDate?: string | null; // Resolved ISO string or null
  designationName?: string | null;
  designationId?: string | null;
  assignedSections: string[];
  computedStatus: 'ACTIVE' | 'INACTIVE';
  isIncomplete: boolean;
  action: 'CREATE' | 'UPDATE' | 'SKIP';
  existingEmployeeId?: string;
  existingEmployeeCode?: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export class BulkEmployeeValidateResponseDto {
  @ApiProperty({ example: 50 })
  totalRows!: number;

  @ApiProperty({ example: 45 })
  validRows!: number;

  @ApiProperty({ example: 5 })
  invalidRows!: number;

  @ApiProperty({ example: 40 })
  newCount!: number;

  @ApiProperty({ example: 5 })
  updateCount!: number;

  @ApiProperty({ example: 10 })
  incompleteCount!: number;

  rows!: EmployeeRowValidationResult[];
}

export class BulkEmployeeImportResponseDto {
  @ApiProperty({ example: 50 })
  totalRows!: number;

  @ApiProperty({ example: 40 })
  createdCount!: number;

  @ApiProperty({ example: 8 })
  updatedCount!: number;

  @ApiProperty({ example: 2 })
  skippedCount!: number;

  @ApiProperty({ example: 0 })
  failedCount!: number;

  @ApiProperty({ example: 10 })
  incompleteProfilesCount!: number;

  @ApiProperty({
    type: [Object],
    description: 'Detailed errors / skipped rows for error reporting export',
  })
  details!: Array<{
    rowIndex: number;
    fullName: string;
    memberNo?: number;
    nic?: string;
    status: 'CREATED' | 'UPDATED' | 'SKIPPED' | 'FAILED';
    employeeCode?: string;
    message?: string;
  }>;
}
