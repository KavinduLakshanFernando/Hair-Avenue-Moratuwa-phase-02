import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerResponseDto {
  @ApiProperty({ example: 'b5f09673-8cb2-47ef-a843-e6507c39b7f5' })
  id!: string;

  @ApiProperty({ example: 'CUST-00001' })
  customerCode!: string;

  @ApiProperty({ example: 'Sunil Wickramasinghe' })
  fullName!: string;

  @ApiProperty({ example: '0771234567' })
  mobileNumber!: string;

  @ApiProperty({ example: '+94771234567' })
  normalizedMobileNumber!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'sunil.w@example.com' })
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '45 Galle Road, Colombo 03' })
  address?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'MALE' })
  gender?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '1990-05-15T00:00:00.000Z' })
  birthDate?: Date | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Prefers organic herbal shampoos.' })
  notes?: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'admin-uuid' })
  createdById?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'admin-uuid' })
  updatedById?: string | null;

  @ApiProperty({ example: '2026-11-06T05:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-11-06T05:00:00.000Z' })
  updatedAt!: Date;
}

export class PaginatedCustomerResponseDto {
  @ApiProperty({ type: [CustomerResponseDto] })
  items!: CustomerResponseDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 5 })
  totalPages!: number;
}
