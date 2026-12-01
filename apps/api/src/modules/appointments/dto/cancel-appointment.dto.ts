import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class CancelAppointmentDto {
  @ApiProperty({
    example: 'Customer called to cancel due to illness',
    description: 'Mandatory reason for cancelling the appointment',
  })
  @IsNotEmpty()
  @IsString()
  @MinLength(3)
  reason!: string;
}

