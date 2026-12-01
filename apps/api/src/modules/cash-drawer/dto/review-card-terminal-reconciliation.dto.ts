import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export enum CardReconciliationReviewStatusDto {
  UNDER_REVIEW = 'UNDER_REVIEW',
  RESOLVED = 'RESOLVED',
}

export class ReviewCardTerminalReconciliationDto {
  @ApiProperty({ enum: CardReconciliationReviewStatusDto })
  @IsEnum(CardReconciliationReviewStatusDto)
  status!: CardReconciliationReviewStatusDto;

  @ApiProperty({ description: 'Audited explanation for mismatch resolution' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reviewNotes!: string;
}