import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class VoidInvoiceDto {
  @ApiProperty({
    description: 'Mandatory justification reason for voiding this invoice (minimum 5 characters)',
    example: 'Client cancelled appointment before service commencement; billed by mistake',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Void reason must be at least 5 characters long' })
  reason!: string;
}

