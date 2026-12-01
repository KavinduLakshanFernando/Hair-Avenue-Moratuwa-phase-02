import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateRetailRoutingDto {
  @ApiProperty({
    description: 'Target parent salon section UUID (must be GENTS, LADIES, or WEDDINGS)',
    example: 'sec-ladies-uuid',
  })
  @IsUUID()
  @IsNotEmpty()
  parentSectionId!: string;

  @ApiPropertyOptional({
    description: 'Mandatory or administrative reason for changing Retail parent financial routing',
    example: 'Directing retail product card collections through Ladies reception counter',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
