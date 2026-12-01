import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsOptional, IsUUID } from 'class-validator';

export class AssignSectionCardTerminalsDto {
  @ApiProperty({
    description: 'Array of card terminal UUIDs to map to this section',
    example: ['ct-uuid-1', 'ct-uuid-2'],
  })
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  cardTerminalIds!: string[];

  @ApiPropertyOptional({
    description: 'Optional default card terminal UUID for this section (must be included in cardTerminalIds)',
    example: 'ct-uuid-1',
  })
  @IsOptional()
  @IsUUID()
  defaultCardTerminalId?: string;
}
