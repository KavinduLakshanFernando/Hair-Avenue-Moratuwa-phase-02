import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
  IsOptional,
  IsArray,
} from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({
    description: 'Unique role identifier name in uppercase',
    example: 'SENIOR_STYLIST',
  })
  @IsString()
  @IsNotEmpty({ message: 'Role name is required' })
  @MinLength(2, { message: 'Role name must be at least 2 characters' })
  @MaxLength(50, { message: 'Role name cannot exceed 50 characters' })
  @Matches(/^[A-Z0-9_]+$/, {
    message: 'Role name must contain only uppercase letters, numbers, and underscores',
  })
  name!: string;

  @ApiPropertyOptional({
    description: 'Human-readable description of role duties and access',
    example: 'Senior styling staff with schedule override permissions',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional({
    description: 'List of permission codes to assign to the new role',
    example: ['services.read', 'appointments.create'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];
}

