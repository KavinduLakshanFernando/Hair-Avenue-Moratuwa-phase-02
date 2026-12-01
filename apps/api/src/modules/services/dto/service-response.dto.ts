import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ServiceSectionSummaryDto {
  @ApiProperty({ example: 's1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class ServiceCategorySummaryDto {
  @ApiProperty({ example: 'c1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 'Hair' })
  name!: string;
}

export class ServiceResponseDto {
  @ApiProperty({ example: 'srv1234-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 'SRV-GENT-001' })
  serviceCode!: string;

  @ApiProperty({ example: 'Executive Haircut & Wash' })
  name!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Includes consultation, hair wash, precision cut, and blow dry styling',
  })
  description!: string | null;

  @ApiProperty({ example: 2500.0 })
  price!: number;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 45 })
  durationMinutes!: number | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'https://dartcodes.data.sgp1.digitaloceanspaces.com/hair_avanue/services/srv1.jpg',
  })
  imageUrl!: string | null;

  @ApiProperty({ example: 's1234567-89ab-cdef-0123-456789abcdef' })
  sectionId!: string;

  @ApiProperty({ example: 'c1234567-89ab-cdef-0123-456789abcdef' })
  categoryId!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ type: ServiceSectionSummaryDto })
  section!: ServiceSectionSummaryDto;

  @ApiProperty({ type: ServiceCategorySummaryDto })
  category!: ServiceCategorySummaryDto;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  updatedAt!: string;
}

export class PaginatedServicesResponseDto {
  @ApiProperty({ type: [ServiceResponseDto] })
  items!: ServiceResponseDto[];

  @ApiProperty({ example: 25 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;
}

