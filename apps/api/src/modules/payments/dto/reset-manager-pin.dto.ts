import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ResetManagerPinDto {
  @ApiProperty({
    description: 'Mandatory audited justification reason for resetting manager approval PIN',
    example: 'Manager requested PIN reset after forgetting credential',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Reset justification reason must be at least 5 characters long' })
  @MaxLength(500)
  reason!: string;
}

