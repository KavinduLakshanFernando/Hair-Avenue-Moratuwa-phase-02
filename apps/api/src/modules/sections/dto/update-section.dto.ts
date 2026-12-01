import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateSectionDto {
  @ApiPropertyOptional({
    description: 'Configurable section display name',
    example: 'Gents Salon & Barbering',
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Section name must be at least 2 characters long' })
  @MaxLength(100, { message: 'Section name cannot exceed 100 characters' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Detailed description of the business section',
    example: 'Dedicated to men hair, beard styling and treatments',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Description cannot exceed 255 characters' })
  description?: string;
}

export class ToggleSectionStatusDto {
  @ApiProperty({
    description: 'Active status of the business section',
    example: true,
  })
  @IsBoolean({ message: 'isActive must be a boolean' })
  isActive!: boolean;
}
