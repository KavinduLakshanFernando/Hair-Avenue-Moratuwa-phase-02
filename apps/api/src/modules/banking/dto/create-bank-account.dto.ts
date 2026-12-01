import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateBankAccountDto {
  @ApiProperty({
    description: 'Human-readable account alias or display name',
    example: 'Commercial Bank - Gents Main',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  accountAlias!: string;

  @ApiProperty({
    description: 'Commercial financial institution or bank name',
    example: 'Commercial Bank of Ceylon',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  bankName!: string;

  @ApiProperty({
    description: 'Official corporate account holder registered name',
    example: 'Hair Avenue Pvt Ltd',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  accountHolderName!: string;

  @ApiProperty({
    description: 'Bank account number (protected and masked in general responses)',
    example: '1000889911',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(4)
  @MaxLength(50)
  accountNumber!: string;

  @ApiPropertyOptional({
    description: 'Bank branch name or location',
    example: 'Colombo 03',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  branch?: string;

  @ApiPropertyOptional({
    description: 'Operating currency code (defaults to LKR)',
    example: 'LKR',
    default: 'LKR',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string = 'LKR';

  @ApiPropertyOptional({
    description: 'Internal administrative notes',
    example: 'Primary collection account for Gents styling section',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
