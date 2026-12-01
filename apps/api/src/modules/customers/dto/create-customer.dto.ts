import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsOptional,
  IsEmail,
  IsDateString,
  IsIn,
} from 'class-validator';

export class CreateCustomerDto {
  @ApiProperty({
    description: 'Full name of the customer',
    example: 'Sunil Wickramasinghe',
    minLength: 2,
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @ApiProperty({
    description: 'Primary mobile number (Sri Lankan local 07X or international E.164)',
    example: '0771234567',
    minLength: 7,
    maxLength: 25,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(7)
  @MaxLength(25)
  mobileNumber!: string;

  @ApiPropertyOptional({
    description: 'Customer email address',
    example: 'sunil.w@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Customer street address or location',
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
    example: 'Prefers organic herbal shampoos. Regular Friday appointment client.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

