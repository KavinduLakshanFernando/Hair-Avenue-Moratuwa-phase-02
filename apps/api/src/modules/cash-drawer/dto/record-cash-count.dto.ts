import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsObject, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { CashDrawerCountEventType } from '@prisma/client';

export class RecordCashCountDto {
  @ApiProperty({ enum: CashDrawerCountEventType })
  @IsEnum(CashDrawerCountEventType)
  eventType!: CashDrawerCountEventType;

  @ApiProperty({ minimum: 0, example: 51250 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  countedTotal!: number;

  @ApiPropertyOptional({
    description: 'Denomination breakdown map keyed by denomination value',
    example: { '5000': 10, '100': 25 },
  })
  @IsOptional()
  @IsObject()
  denominationBreakdown?: Record<string, number>;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}