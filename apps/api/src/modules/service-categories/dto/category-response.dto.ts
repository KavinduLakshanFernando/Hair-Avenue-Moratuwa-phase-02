import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CategorySectionSummaryDto {
  @ApiProperty({ example: 's1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class ServiceCategoryResponseDto {
  @ApiProperty({ example: 'c1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 's1234567-89ab-cdef-0123-456789abcdef' })
  sectionId!: string;

  @ApiProperty({ example: 'Hair' })
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Hair care, styling, and cut services' })
  description!: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: 8 })
  serviceCount!: number;

  @ApiProperty({ type: CategorySectionSummaryDto })
  section!: CategorySectionSummaryDto;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  updatedAt!: string;
}

