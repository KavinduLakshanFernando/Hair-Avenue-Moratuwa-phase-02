import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength, MaxLength, IsOptional, IsBoolean } from 'class-validator';

export class CreateDesignationDto {
  @ApiProperty({
    description: 'Unique designation title',
    example: 'Senior Hairdresser',
  })
  @IsString()
  @IsNotEmpty({ message: 'Designation name is required' })
  @MinLength(2, { message: 'Designation name must be at least 2 characters long' })
  @MaxLength(50, { message: 'Designation name cannot exceed 50 characters' })
  name!: string;

  @ApiPropertyOptional({
    description: 'Description of the role and responsibilities',
    example: 'Advanced hairdresser handling specialized treatments and VIP clients',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Description cannot exceed 255 characters' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Whether employees with this designation are eligible to perform salon services',
    example: true,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  canPerformServices?: boolean;
}

export class UpdateDesignationDto {
  @ApiPropertyOptional({
    description: 'Updated designation name',
    example: 'Master Hairdresser',
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Designation name must be at least 2 characters long' })
  @MaxLength(50, { message: 'Designation name cannot exceed 50 characters' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated description',
    example: 'Top-tier master stylist and trainer',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Description cannot exceed 255 characters' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Whether employees with this designation are eligible to perform salon services',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  canPerformServices?: boolean;
}

export class ToggleDesignationStatusDto {
  @ApiProperty({
    description: 'Active status for this designation',
    example: false,
  })
  @IsBoolean()
  isActive!: boolean;
}

export class DesignationResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'Hairdresser' })
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Salon stylist providing haircuts and styling' })
  description!: string | null;

  @ApiProperty({ example: false })
  canPerformServices!: boolean;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: 8 })
  employeeCount!: number;

  @ApiProperty({ example: '2026-01-15T00:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-15T00:00:00.000Z' })
  updatedAt!: string;
}
