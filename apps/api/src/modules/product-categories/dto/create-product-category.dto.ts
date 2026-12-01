import { IsString, IsNotEmpty, MinLength, MaxLength, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateProductCategoryDto {
  @ApiProperty({
    description: 'Unique name of the product category',
    example: 'Hair Shampoos',
    minLength: 2,
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({
    description: 'Detailed description of this product category',
    example: 'Daily and professional cleansing shampoos for all hair types',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;
}
