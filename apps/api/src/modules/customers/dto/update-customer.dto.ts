import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsEmail,
  IsDateString,
  IsIn,
} from 'class-validator';

export class UpdateCustomerDto {
  @ApiPropertyOptional({
    description: 'Updated full name of the customer',
    example: 'Sunil Wickramasinghe',
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Updated primary mobile number',
    example: '0779876543',
    minLength: 7,
    maxLength: 25,
  })
  @IsOptional()
  @IsString()
  @MinLength(7)
  @MaxLength(25)
  mobileNumber?: string;

  @ApiPropertyOptional({
    description: 'Updated customer email address',
    example: 'sunil.w@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Updated customer street address',
    example: '45 Galle Road, Colombo 03',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @ApiPropertyOptional({
    description: 'Gender category for section styling reference',
    example: 'MALE',
    enum: ['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED'])
  gender?: string;

  @ApiPropertyOptional({
    description: 'Customer birthday (ISO 8601 string: YYYY-MM-DD)',
    example: '1990-05-15',
  })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiPropertyOptional({
    description: 'Special customer styling preferences, notes, or allergies',
    example: 'Prefers organic herbal shampoos.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Reason for modification (recorded in customer profile history)',
    example: 'Customer requested phone number update',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}

