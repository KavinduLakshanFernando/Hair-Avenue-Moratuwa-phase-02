import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class ApproveBankTransferDto {
  @ApiProperty({
    description: 'Private Manager Approval PIN (4-8 digits numeric, separate from login password)',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4,8}$/, { message: 'Approval PIN must be between 4 and 8 numeric digits' })
  approvalPin!: string;

  @ApiProperty({
    description: 'Mandatory Manager attestation confirming independent verification against actual bank records/portal',
    example: true,
  })
  @IsBoolean()
  bankVerifiedAccountChecked!: boolean;

  @ApiPropertyOptional({
    description: 'Optional manager verification notes or internal bank audit reference',
    example: 'Verified on Commercial Bank Corporate portal at 11:15 AM',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  verificationNotes?: string;
}

