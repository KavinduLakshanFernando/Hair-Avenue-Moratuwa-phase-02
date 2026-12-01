import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class ManagerCloseCashDrawerDto {
  @ApiProperty({
    description: 'Actual physically counted cash balance in drawer at emergency closing (LKR). Cannot be negative.',
    example: 24500,
    minimum: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Actual counted cash cannot be negative' })
  actualCountedCash!: number;

  @ApiProperty({
    description: 'Mandatory justification for manager emergency override closing of another cashier’s session',
    example: 'Original cashier had sudden medical emergency; floor manager took over closing count',
    minLength: 5,
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty({ message: 'Manager override reason is mandatory' })
  @MinLength(5, { message: 'Override reason must be at least 5 characters long' })
  @MaxLength(500, { message: 'Override reason cannot exceed 500 characters' })
  overrideReason!: string;

  @ApiPropertyOptional({
    description: 'Optional additional closing remarks or handover notes',
    example: 'Cash bag sealed and placed in safe in presence of senior stylist',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  closingNotes?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  varianceExplanation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  denominationBreakdown?: Record<string, number>;
}

