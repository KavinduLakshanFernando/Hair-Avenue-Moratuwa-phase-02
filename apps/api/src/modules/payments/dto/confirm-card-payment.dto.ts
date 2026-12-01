import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, Matches, IsOptional } from 'class-validator';

export class ConfirmCardPaymentDto {
  @ApiProperty({
    description: 'Physical card terminal transaction reference number or slip trace number',
    example: 'TXN-984210',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  terminalTxnRef!: string;

  @ApiPropertyOptional({
    description: 'Bank authorization code returned by physical terminal (optional)',
    example: 'AUTH-49281',
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  cardAuthCode?: string;

  @ApiPropertyOptional({
    description: 'Safe last 4 digits of card printed on receipt slip (never PAN or CVV)',
    example: '4321',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}$/, { message: 'cardLast4 must be exactly 4 numeric digits' })
  cardLast4?: string;

  @ApiPropertyOptional({
    description: 'Optional confirmation notes',
    example: 'Customer used Visa Signature debit card',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;
}

