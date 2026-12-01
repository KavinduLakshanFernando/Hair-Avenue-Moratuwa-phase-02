import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ExpenseCategoryResponseDto {
  @ApiProperty({ example: '6321a9a9-cd51-4b4d-bb8f-22d30098c065' })
  id!: string;

  @ApiProperty({ example: 'PETTY_CASH' })
  code!: string;

  @ApiProperty({ example: 'Petty Cash' })
  name!: string;

  @ApiPropertyOptional({ example: 'Day-to-day petty operational expenses' })
  description?: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiPropertyOptional({ example: 5, description: 'Number of recorded expenses in this category' })
  expenseCount?: number;

  @ApiPropertyOptional({ example: 12500, description: 'Total amount spent in this category' })
  totalSpent?: number;
}
