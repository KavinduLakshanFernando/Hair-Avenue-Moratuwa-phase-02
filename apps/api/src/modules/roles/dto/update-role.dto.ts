import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  Matches,
  IsBoolean,
} from 'class-validator';

export class UpdateRoleDto {
  @ApiPropertyOptional({
    description: 'Updated role name (custom roles only)',
    example: 'SENIOR_STYLIST_LEAD',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Matches(/^[A-Z0-9_]+$/, {
    message: 'Role name must contain only uppercase letters, numbers, and underscores',
  })
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated description of role responsibilities',
    example: 'Lead styling staff managing schedules and VIP customer services',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

export class ToggleRoleStatusDto {
  @ApiProperty({
    description: 'Active status flag (custom roles only; system roles cannot be deactivated)',
    example: true,
  })
  @IsBoolean()
  isActive!: boolean;
}

