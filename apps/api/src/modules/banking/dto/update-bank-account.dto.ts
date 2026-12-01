import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateBankAccountDto {
  @ApiPropertyOptional({
    description: 'Human-readable account alias or display name',
    example: 'Commercial Bank - Gents Main',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  accountAlias?: string;

  @ApiPropertyOptional({
    description: 'Commercial financial institution or bank name',
    example: 'Commercial Bank of Ceylon',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  bankName?: string;

  @ApiPropertyOptional({
    description: 'Official corporate account holder registered name',
    example: 'Hair Avenue Pvt Ltd',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  accountHolderName?: string;

  @ApiPropertyOptional({
    description: 'New account number if changing (leave empty to retain current)',
    example: '1000889911',
  })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(50)
  accountNumber?: string;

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
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional({
    description: 'Internal administrative notes',
    example: 'Primary collection account for Gents styling section',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

