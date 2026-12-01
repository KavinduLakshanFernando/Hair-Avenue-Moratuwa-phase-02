import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateCardTerminalDto {
  @ApiProperty({
    description: 'Unique internal terminal code',
    example: 'TERM-GENTS-01',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(50)
  terminalCode!: string;

  @ApiProperty({
    description: 'Descriptive name for internal identification',
    example: 'Gents POS Counter Terminal',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  terminalName!: string;

  @ApiProperty({
    description: 'Merchant acquirer or payment processing provider',
    example: 'Commercial Bank',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  provider!: string;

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
    description: 'Linked bank account UUID for daily card settlements',
    example: 'ba-uuid-1',
  })
  @IsOptional()
  @IsUUID()
  settlementBankAccountId?: string;

  @ApiPropertyOptional({
    description: 'Administrative device notes',
    example: 'Positioned at main Gents checkout counter',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
