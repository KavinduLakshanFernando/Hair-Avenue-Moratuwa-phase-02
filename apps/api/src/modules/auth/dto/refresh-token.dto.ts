import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiPropertyOptional({
    description: 'Refresh token (optional if transmitted via HttpOnly cookie)',
    example: 'd41d8cd98f00b204e9800998ecf8427e...',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

