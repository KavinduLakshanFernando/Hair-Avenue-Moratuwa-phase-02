import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerLookupItemDto {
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

  @ApiPropertyOptional({ type: String, nullable: true, example: 'MALE' })
  gender?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'sunil.w@example.com' })
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Prefers organic herbal shampoos.' })
  notes?: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({
    description: 'Whether multiple active customer profiles share this normalized mobile number',
    example: false,
  })
  hasSharedPhone!: boolean;
}
