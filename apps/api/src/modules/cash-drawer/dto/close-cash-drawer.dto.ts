import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CloseCashDrawerDto {
  @ApiProperty({
    description: 'Actual physically counted cash balance in drawer at closing (LKR). Cannot be negative.',
    example: 24500,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Actual counted cash cannot be negative' })
  actualCountedCash!: number;

  @ApiPropertyOptional({
    description: 'Optional closing remarks, discrepancy explanation, or shift notes',
    example: 'Evening closing count performed and verified by cashier',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  closingNotes?: string;

  @ApiPropertyOptional({
    description: 'Required when closing variance is not zero',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  varianceExplanation?: string;

  @ApiPropertyOptional({
    description: 'Optional denomination breakdown for closing physical count',
    example: { '5000': 8, '1000': 12 },
  })
  @IsOptional()
  @IsObject()
  denominationBreakdown?: Record<string, number>;
}

