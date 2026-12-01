import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsOptional, IsUUID } from 'class-validator';

export class AssignSectionBankAccountsDto {
  @ApiProperty({
    description: 'Array of bank account UUIDs to map to this section',
    example: ['ba-uuid-1', 'ba-uuid-2'],
  })
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  bankAccountIds!: string[];

  @ApiPropertyOptional({
    description: 'Optional default bank account UUID for this section (must be included in bankAccountIds)',
    example: 'ba-uuid-1',
  })
  @IsOptional()
  @IsUUID()
  defaultBankAccountId?: string;
}
