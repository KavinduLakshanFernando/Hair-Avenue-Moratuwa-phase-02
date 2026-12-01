import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProductCategoryResponseDto {
  @ApiProperty({
    description: 'Unique identifier of the product category',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id!: string;

  @ApiProperty({ description: 'Immutable category code for structured barcodes', example: 1 })
  categoryCode!: number;

  @ApiProperty({
    description: 'Category name',
    example: 'Hair Shampoos',
  })
  name!: string;

  @ApiPropertyOptional({
    description: 'Category description',
    type: String,
    nullable: true,
    example: 'Daily and professional cleansing shampoos',
  })
  description?: string | null;

  @ApiProperty({
    description: 'Active status',
    example: true,
  })
  isActive!: boolean;

  @ApiProperty({
    description: 'Number of products assigned to this category',
    example: 12,
  })
  productCount!: number;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2026-11-09T08:00:00.000Z',
  })
  createdAt!: string;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2026-11-09T08:00:00.000Z',
  })
  updatedAt!: string;
}
