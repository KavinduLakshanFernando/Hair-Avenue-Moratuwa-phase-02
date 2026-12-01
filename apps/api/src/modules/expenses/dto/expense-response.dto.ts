import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExpensePaymentMethod, ExpenseStatus } from '@prisma/client';
import { ExpenseCategoryResponseDto } from './expense-category-response.dto';

export class ExpenseUserSummaryDto {
  @ApiProperty({ example: 'usr-123' })
  id!: string;

  @ApiProperty({ example: 'kavindu Lakshan' })
  fullName!: string;

  @ApiProperty({ example: 'kavindu' })
  username!: string;
}

export class ExpenseSectionSummaryDto {
  @ApiProperty({ example: 'sec-123' })
  id!: string;

  @ApiProperty({ example: 'GENTS' })
  code!: string;

  @ApiProperty({ example: 'Gents Section' })
  name!: string;
}

export class ExpenseResponseDto {
  @ApiProperty({ example: 'exp-uuid-123' })
  id!: string;

  @ApiProperty({ example: 'EXP-00001' })
  expenseNumber!: string;

  @ApiProperty({ example: 'Tea and refreshments for salon staff' })
  description!: string;

  @ApiProperty({ example: 1250.0 })
  amount!: number;

  @ApiProperty({ enum: ExpensePaymentMethod, example: ExpensePaymentMethod.CASH })
  paymentMethod!: ExpensePaymentMethod;

  @ApiProperty({ enum: ExpenseStatus, example: ExpenseStatus.PAID })
  status!: ExpenseStatus;

  @ApiPropertyOptional({ example: 'REC-98214' })
  receiptReference?: string | null;

  @ApiProperty()
  expenseDate!: Date;

  @ApiProperty({ type: ExpenseCategoryResponseDto })
  category!: ExpenseCategoryResponseDto;

  @ApiPropertyOptional({ type: ExpenseSectionSummaryDto })
  section?: ExpenseSectionSummaryDto | null;

  @ApiProperty({ type: ExpenseUserSummaryDto })
  createdBy!: ExpenseUserSummaryDto;

  @ApiPropertyOptional({ example: 'drawer-session-id' })
  cashDrawerSessionId?: string | null;

  @ApiPropertyOptional({ example: 'drawer-movement-id' })
  cashDrawerMovementId?: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class ExpensesListResponseDto {
  @ApiProperty({ type: [ExpenseResponseDto] })
  items!: ExpenseResponseDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;

  @ApiProperty({ example: 145000.0 })
  totalAmount!: number;
}
