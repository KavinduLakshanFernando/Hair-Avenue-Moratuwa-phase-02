import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class AppointmentCalendarQueryDto {
  @ApiProperty({
    example: '2026-11-01T00:00:00.000Z',
    description: 'Start of calendar view window in ISO 8601 or YYYY-MM-DD',
  })
  @IsNotEmpty()
  @IsDateString()
  startDate!: string;

  @ApiProperty({
    example: '2026-11-07T23:59:59.999Z',
    description: 'End of calendar view window in ISO 8601 or YYYY-MM-DD',
  })
  @IsNotEmpty()
  @IsDateString()
  endDate!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Filter calendar slots by business section UUID',
  })
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Filter calendar slots by performing hairdresser UUID',
  })
  @IsOptional()
  @IsUUID()
  performerId?: string;
}

