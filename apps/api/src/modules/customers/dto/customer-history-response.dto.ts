import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerHistoryResponseDto {
  @ApiProperty({ example: 'b5f09673-8cb2-47ef-a843-e6507c39b7f5' })
  id!: string;

  @ApiProperty({ example: 'c1234567-8cb2-47ef-a843-e6507c39b7f5' })
  customerId!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'admin-uuid' })
  changedById?: string | null;

  @ApiProperty({ example: 'UPDATED', enum: ['CREATED', 'UPDATED', 'STATUS_CHANGED'] })
  action!: string;

  @ApiProperty({ example: 'Updated mobile number from 0771234567 to 0779876543' })
  changeSummary!: string;

  @ApiPropertyOptional({
    type: Object,
    nullable: true,
    description: 'Detailed field-level changes',
    example: { mobileNumber: { old: '0771234567', new: '0779876543' } },
  })
  diff?: Record<string, unknown> | null;

  @ApiProperty({ example: '2026-11-06T05:00:00.000Z' })
  createdAt!: Date;
}
