import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({ description: 'Updated email address', example: 'nimal.updated@hairavenue.local' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ description: 'Updated full name', example: 'Nimal S. Perera' })
  @IsOptional()
  @IsString()
  fullName?: string;
}

