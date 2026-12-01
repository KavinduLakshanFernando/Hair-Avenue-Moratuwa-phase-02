import { ApiProperty } from '@nestjs/swagger';
import { CashDrawerSessionResponseDto } from './cash-drawer-session-response.dto';

export class PaginatedSessionsResponseDto {
  @ApiProperty({ type: [CashDrawerSessionResponseDto] })
  data!: CashDrawerSessionResponseDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;
}

