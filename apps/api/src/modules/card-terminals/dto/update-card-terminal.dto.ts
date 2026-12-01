import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class UpdateCardTerminalDto {
  @ApiPropertyOptional({
    description: 'Unique internal terminal code',
    example: 'TERM-GENTS-01',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  terminalCode?: string;

  @ApiPropertyOptional({
    description: 'Descriptive name for internal identification',
    example: 'Gents POS Counter Terminal',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  terminalName?: string;

  @ApiPropertyOptional({
    description: 'Merchant acquirer or payment processing provider',
    example: 'Commercial Bank',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  provider?: string;

  @ApiPropertyOptional({
    description: 'Hardware device model',
    example: 'Verifone V200t',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @ApiPropertyOptional({
    description: 'Physical hardware serial number',
    example: 'SN-VF-8899221',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  serialNumber?: string;

  @ApiPropertyOptional({
    description: 'Bank-assigned Terminal Identification number (TID)',
    example: 'TID-COMM-001',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  tid?: string;

  @ApiPropertyOptional({
    description: 'Linked bank account UUID for daily card settlements (pass null or empty to unassign)',
    example: 'ba-uuid-1',
  })
  @IsOptional()
  @IsUUID()
  settlementBankAccountId?: string | null;

  @ApiPropertyOptional({
    description: 'Administrative device notes',
    example: 'Positioned at main Gents checkout counter',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

