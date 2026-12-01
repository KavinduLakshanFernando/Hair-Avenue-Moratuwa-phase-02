import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Matches,
} from 'class-validator';

export class EnrollManagerPinDto {
  @ApiProperty({
    description: 'Current login password for identity re-authentication before PIN enrollment',
    example: 'ManagerSecure@2026!',
  })
  @IsString()
  @IsNotEmpty()
  currentPassword!: string;

  @ApiProperty({
    description: 'New private Manager Approval PIN (4-8 digits numeric, separate from login password)',
    example: '789123',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4,8}$/, { message: 'Approval PIN must be between 4 and 8 numeric digits' })
  newPin!: string;

  @ApiProperty({
    description: 'Confirm new PIN (must match newPin exactly)',
    example: '789123',
  })
  @IsString()
  @IsNotEmpty()
  confirmPin!: string;
}

