import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class LinkUserAccountDto {
  @ApiPropertyOptional({
    description: 'UUID of the existing UserAccount to link, or null to unlink the existing user account',
    example: 'c1234567-89ab-cdef-0123-456789abcdef',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsUUID('4', { message: 'User ID must be a valid UUID' })
  userId?: string | null;
}

