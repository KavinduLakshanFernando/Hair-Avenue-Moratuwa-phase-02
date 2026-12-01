import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MinLength } from 'class-validator';

export class CorrectCompletedLineEmployeeDto {
  @ApiProperty({
    description: 'Target employee to assign as performer for this issued invoice line',
    example: 'b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e',
  })
  @IsUUID()
  @IsNotEmpty()
  employeeId!: string;

  @ApiProperty({
    description:
      'Current performer ID on the line when the correction was requested (concurrency guard)',
    example: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
  })
  @IsUUID()
  @IsNotEmpty()
  expectedPerformerId!: string;

  @ApiProperty({
    description: 'Mandatory justification for correcting employee attribution on a completed sale',
    example: 'Incorrect employee selected during billing',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Correction reason must be at least 5 characters long' })
  reason!: string;
}