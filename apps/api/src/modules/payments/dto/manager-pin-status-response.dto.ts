import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ManagerPinStatusResponseDto {
  @ApiProperty({ description: 'Whether the current authenticated user has configured an approval PIN', example: true })
  isEnrolled!: boolean;

  @ApiProperty({ description: 'Whether the approval PIN is temporarily locked due to failed attempts', example: false })
  isLocked!: boolean;

  @ApiPropertyOptional({ description: 'Timestamp until which PIN verification is locked', example: '2026-11-06T11:30:00.000Z' })
  lockedUntil?: string | null;

  @ApiPropertyOptional({ description: 'Timestamp when the approval PIN was last set or updated', example: '2026-11-06T09:00:00.000Z' })
  lastChangedAt?: string | null;
}

