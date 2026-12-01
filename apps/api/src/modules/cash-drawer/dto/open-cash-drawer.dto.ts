import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class OpenCashDrawerDto {
  @ApiProperty({
    description: 'Actual physically counted opening cash amount (LKR). May be zero, cannot be negative.',
    example: 5000,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Opening cash amount cannot be negative' })
  openingCash!: number;

  @ApiPropertyOptional({
    description: 'Optional opening notes or shift handover comments',
    example: 'Morning shift opening float verified by cashier',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Required when counted opening cash differs from configured default expected float',
    example: 'Safe had only LKR 45,000 this morning; verified by manager',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  openingVarianceReason?: string;

  @ApiPropertyOptional({
    description: 'Optional denomination breakdown for audited opening count',
    example: { '5000': 10 },
  })
  @IsOptional()
  @IsObject()
  denominationBreakdown?: Record<string, number>;
}

