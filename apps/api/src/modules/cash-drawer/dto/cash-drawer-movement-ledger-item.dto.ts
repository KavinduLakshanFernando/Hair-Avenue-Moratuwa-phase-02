import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CashDrawerMovementResponseDto } from './cash-drawer-movement-response.dto';

export class CashDrawerMovementLedgerItemDto extends CashDrawerMovementResponseDto {
  @ApiProperty({ description: 'Running expected physical cash after this movement', example: 52500 })
  runningBalance!: number;

  @ApiProperty({ description: 'Display category for UI', example: 'POS_CASH_SALE' })
  category!: string;

  @ApiPropertyOptional({ description: 'Section code when sourced from POS payment', example: 'GENTS' })
  sectionCode?: string | null;
}