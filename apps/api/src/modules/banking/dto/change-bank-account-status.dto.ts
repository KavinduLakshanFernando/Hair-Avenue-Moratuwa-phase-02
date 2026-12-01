import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class ChangeBankAccountStatusDto {
  @ApiProperty({
    description: 'Target active status',
    example: false,
  })
  @IsBoolean()
  @IsNotEmpty()
  isActive!: boolean;

  @ApiPropertyOptional({
    description: 'Justification reason for status change',
    example: 'Account temporarily suspended for quarterly audit',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
