import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SectionResponseDto {
  @ApiProperty({ example: 's1234567-89ab-cdef-0123-456789abcdef' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Men styling and grooming services' })
  description!: string | null;

  @ApiProperty({ example: true })
  isSystem!: boolean;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: 4 })
  categoryCount!: number;

  @ApiProperty({ example: 12 })
  serviceCount!: number;

  @ApiProperty({ example: 6 })
  assignedEmployeeCount!: number;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  updatedAt!: string;
}

