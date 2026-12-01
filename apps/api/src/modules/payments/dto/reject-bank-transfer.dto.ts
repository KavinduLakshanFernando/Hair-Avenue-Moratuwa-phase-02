import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RejectBankTransferDto {
  @ApiProperty({
    description: 'Private Manager Approval PIN (4-8 digits numeric, separate from login password)',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4,8}$/, { message: 'Approval PIN must be between 4 and 8 numeric digits' })
  approvalPin!: string;

  @ApiProperty({
    description: 'Mandatory justification reason for rejecting the pending bank transfer',
    example: 'Funds not received in destination account after banking verification',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Rejection reason must be at least 5 characters long' })
  @MaxLength(500)
  rejectionReason!: string;
}

