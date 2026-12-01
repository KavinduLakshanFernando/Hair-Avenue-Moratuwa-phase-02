import { ApiProperty } from '@nestjs/swagger';
import { CurrentUserDto } from './current-user.dto';

export class AuthResponseDto {
  @ApiProperty({ description: 'Short-lived JWT access token', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ description: 'Refresh token (also delivered via HttpOnly cookie)', example: '7b5993...' })
  refreshToken!: string;

  @ApiProperty({ description: 'Access token expiration timeframe', example: '15m' })
  expiresIn!: string;

  @ApiProperty({ description: 'Authenticated user profile and permissions', type: () => CurrentUserDto })
  user!: CurrentUserDto;
}

