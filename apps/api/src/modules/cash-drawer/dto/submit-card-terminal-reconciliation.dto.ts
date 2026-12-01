import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class SubmitCardTerminalReconciliationDto {
  @ApiProperty({ description: 'Configured salon card terminal' })
  @IsUUID()
  cardTerminalId!: string;

  @ApiProperty({ example: 45000, description: 'Total settlement amount reported by the physical terminal batch' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Type(() => Number)
  machineBatchAmount!: number;

  @ApiProperty({ example: 12, description: 'Transaction count reported by the terminal batch' })
  @IsInt()
  @Min(0)
  @Type(() => Number)
  machineTransactionCount!: number;

  @ApiPropertyOptional({ example: 'BATCH-2026-1130-01' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  settlementBatchId?: string;

  @ApiPropertyOptional({ description: 'Settlement slip or batch report reference' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  evidenceRef?: string;

  @ApiPropertyOptional({
    description: 'Required when system and machine totals differ',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Explicit settlement window start (defaults to session open)' })
  @IsOptional()
  @IsString()
  settlementPeriodStart?: string;

  @ApiPropertyOptional({ description: 'Explicit settlement window end (defaults to session close or now)' })
  @IsOptional()
  @IsString()
  settlementPeriodEnd?: string;

  @ApiPropertyOptional({ description: 'Business date (YYYY-MM-DD); defaults from session open (Asia/Colombo)' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  businessDate?: string;
}