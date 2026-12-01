import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class GeneratePairingCodeDto {
  @ApiProperty({ example: 'MAIN-POS-01' })
  @IsString()
  @IsNotEmpty()
  counterId!: string;

  @ApiProperty({ example: 'Front Desk Counter 1' })
  @IsString()
  @IsNotEmpty()
  counterName!: string;

  @ApiPropertyOptional({ example: 'MAIN' })
  @IsOptional()
  @IsString()
  branchId?: string;
}

export class PairDeviceDto {
  @ApiProperty({ example: '849201' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  pairingCode!: string;

  @ApiPropertyOptional({ example: 'Chrome Profile B' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  deviceLabel?: string;
}

export class IdentifyCustomerDto {
  @ApiProperty({ example: '0771234567' })
  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;

  @ApiPropertyOptional({ description: 'Client idempotency key' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  requestId?: string;
}

export class CustomerDisplayRegisterDto {
  @ApiProperty({ example: '0771234567' })
  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;

  @ApiProperty({ example: 'Sunil Wickramasinghe' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @ApiProperty({ example: '1990-05-15' })
  @IsDateString()
  birthDate!: string;

  @ApiPropertyOptional({ description: 'Customer consents to data collection for salon services' })
  @IsOptional()
  @IsBoolean()
  consentAccepted?: boolean;

  @ApiPropertyOptional({ description: 'Client idempotency key' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  requestId?: string;
}