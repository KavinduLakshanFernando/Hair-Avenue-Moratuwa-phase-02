import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class ChangeCardTerminalStatusDto {
  @ApiProperty({
    description: 'Target active status',
    example: false,
  })
  @IsBoolean()
  @IsNotEmpty()
  isActive!: boolean;

  @ApiPropertyOptional({
    description: 'Justification reason for status change',
    example: 'Terminal undergoing hardware replacement',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
