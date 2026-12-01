import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ReleaseRetailHoldsDto {
  @ApiPropertyOptional({
    description: 'Why retail unit reservations were released',
    example: 'POS payment failed',
  })
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(500)
  reason?: string;
}