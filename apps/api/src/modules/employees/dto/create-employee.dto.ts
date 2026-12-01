import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
  Matches,
  IsOptional,
  IsEmail,
  IsISO8601,
  IsUUID,
  IsArray,
  IsIn,
  IsInt,
  Min,
} from 'class-validator';

export const VALID_SECTIONS = ['GENTS', 'LADIES', 'WEDDINGS', 'RETAIL'] as const;
export type ValidSection = (typeof VALID_SECTIONS)[number];

export class CreateEmployeeDto {
  @ApiPropertyOptional({
    description: 'Unique employee code identifier. If omitted, will be auto-generated.',
    example: 'EMP-001',
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Employee code must be at least 2 characters long' })
  @MaxLength(30, { message: 'Employee code cannot exceed 30 characters' })
  @Matches(/^[A-Z0-9_-]+$/i, {
    message: 'Employee code must contain only alphanumeric characters, dashes, and underscores',
  })
  employeeCode?: string;

  @ApiPropertyOptional({
    description: 'Optional legacy member number from legacy Excel/CSV records',
    example: 101,
  })
  @IsOptional()
  @IsInt({ message: 'Legacy member number must be an integer' })
  @Min(1, { message: 'Legacy member number must be positive' })
  memberNo?: number;

  @ApiProperty({
    description: 'Full name of the employee',
    example: 'Kamal Perera',
  })
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MinLength(2, { message: 'Full name must be at least 2 characters long' })
  @MaxLength(100, { message: 'Full name cannot exceed 100 characters' })
  fullName!: string;

  @ApiPropertyOptional({
    description: 'Name with initials (e.g., K. Kamal Perera)',
    example: 'K. Kamal Perera',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Name with initials cannot exceed 100 characters' })
  nameWithInitials?: string;

  @ApiPropertyOptional({
    description: 'Short display name for POS, receipts, invoices, and scheduling (e.g., Kamal, Kushani)',
    example: 'Kamal',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Display name cannot exceed 50 characters' })
  displayName?: string;

  @ApiPropertyOptional({
    description: 'Sri Lankan National Identity Card (NIC) number',
    example: '199012345678',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20, { message: 'NIC cannot exceed 20 characters' })
  nic?: string;

  @ApiPropertyOptional({
    description: 'Primary contact phone number (optional for legacy imports)',
    example: '+94771234567',
  })
  @IsOptional()
  @IsString()
  @MinLength(7, { message: 'Phone number must be at least 7 characters' })
  @MaxLength(20, { message: 'Phone number cannot exceed 20 characters' })
  @Matches(/^[+0-9\s()-]+$/, {
    message: 'Phone number must contain only valid numeric and dial symbols',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Optional personal or corporate email address',
    example: 'kamal.p@hairavenue.local',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email address format' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Residential or mailing address',
    example: '123 Galle Road, Colombo 03',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Address cannot exceed 255 characters' })
  address?: string;

  @ApiPropertyOptional({
    description: 'Date the employee joined the salon (defaults to today if omitted)',
    example: '2026-01-15T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601({}, { message: 'Join date must be a valid ISO8601 date string' })
  joinDate?: string;

  @ApiPropertyOptional({
    description: 'Exit or termination date of the employee',
    example: '2026-10-31T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601({}, { message: 'Exit date must be a valid ISO8601 date string' })
  exitDate?: string;

  @ApiPropertyOptional({
    description: 'UUID of the configured job designation (optional for legacy imports)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4', { message: 'Designation ID must be a valid UUID' })
  designationId?: string;

  @ApiPropertyOptional({
    description: 'Assigned business reporting sections (GENTS, LADIES, WEDDINGS, RETAIL)',
    example: ['GENTS', 'LADIES'],
    isArray: true,
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'Assigned sections must be an array of section codes or UUIDs' })
  @IsString({ each: true, message: 'Each assigned section must be a string' })
  assignedSections?: string[];

  @ApiPropertyOptional({
    description: 'Administrative or operational notes regarding the employee',
    example: 'Certified color specialist with 5 years experience',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Notes cannot exceed 500 characters' })
  notes?: string;
}

