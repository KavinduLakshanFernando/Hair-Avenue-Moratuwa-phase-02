import { ApiProperty } from '@nestjs/swagger';

export class CashDrawerUserSummaryDto {
  @ApiProperty({ example: '109b8fd2-159e-41d3-a442-8819ab281982' })
  id!: string;

  @ApiProperty({ example: 'Kasun Perera' })
  fullName!: string;

  @ApiProperty({ example: 'kasun.cashier' })
  username!: string;
}

