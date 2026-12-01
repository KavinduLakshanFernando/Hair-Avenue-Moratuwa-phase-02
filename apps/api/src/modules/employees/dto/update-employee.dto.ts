import { ApiPropertyOptional } from '@nestjs/swagger';
import {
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
  IsBoolean,
  IsInt,
  Min,
} from 'class-validator';
import { VALID_SECTIONS } from './create-employee.dto';

export class UpdateEmployeeDto {
  @ApiPropertyOptional({
    description: 'Updated legacy member number',
    example: 101,
  })
  @IsOptional()
  @IsInt({ message: 'Legacy member number must be an integer' })
  @Min(1, { message: 'Legacy member number must be positive' })
  memberNo?: number;

  @ApiPropertyOptional({
    description: 'Updated full name of the employee',
    example: 'Kamal Nimal Perera',
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Full name must be at least 2 characters long' })
  @MaxLength(100, { message: 'Full name cannot exceed 100 characters' })
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Updated name with initials',
    example: 'K. Kamal Perera',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Name with initials cannot exceed 100 characters' })
  nameWithInitials?: string;

  @ApiPropertyOptional({
    description: 'Updated short display name for POS, receipts, and invoices',
    example: 'Kamal',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Display name cannot exceed 50 characters' })
  displayName?: string;

  @ApiPropertyOptional({
    description: 'Updated National Identity Card (NIC) number',
    example: '199012345678',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20, { message: 'NIC cannot exceed 20 characters' })
  nic?: string;

  @ApiPropertyOptional({
    description: 'Updated contact phone number',
    example: '+94779876543',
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
    description: 'Updated optional email address',
    example: 'kamal.updated@hairavenue.local',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email address format' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Updated residential address',
    example: '456 Havelock Road, Colombo 05',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Address cannot exceed 255 characters' })
  address?: string;

  @ApiPropertyOptional({
    description: 'Updated join date ISO8601 string',
    example: '2026-01-15T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601({}, { message: 'Join date must be a valid ISO8601 date string' })
  joinDate?: string;

  @ApiPropertyOptional({
    description: 'Updated exit date ISO8601 string',
    example: '2026-10-31T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601({}, { message: 'Exit date must be a valid ISO8601 date string' })
  exitDate?: string;

  @ApiPropertyOptional({
    description: 'UUID of the updated job designation',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4', { message: 'Designation ID must be a valid UUID' })
  designationId?: string;

  @ApiPropertyOptional({
    description: 'Reason for designation update to record in employee history',
    example: 'Promoted to Senior Hairdresser following annual evaluation',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Designation change reason cannot exceed 255 characters' })
  designationChangeReason?: string;

  @ApiPropertyOptional({
    description: 'Updated assigned sections array',
    example: ['GENTS', 'WEDDINGS'],
    isArray: true,
    type: [String],
  })
  @IsOptional()
  @IsArray({ message: 'Assigned sections must be an array of section codes or UUIDs' })
  @IsString({ each: true, message: 'Each assigned section must be a string' })
  assignedSections?: string[];

  @ApiPropertyOptional({
    description: 'Updated administrative or operational notes',
    example: 'Passed advanced L’Oréal color certification',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Notes cannot exceed 500 characters' })
  notes?: string;
}

export class ToggleEmployeeStatusDto {
  @ApiPropertyOptional({
    description: 'Employment active status (true = active, false = inactive/suspended/resigned)',
    example: false,
  })
  @IsBoolean()
  isActive!: boolean;

  @ApiPropertyOptional({
    description: 'Optional operational reason for status transition',
    example: 'Temporary leave of absence',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
