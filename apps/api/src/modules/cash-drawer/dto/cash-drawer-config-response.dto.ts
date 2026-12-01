import { ApiProperty } from '@nestjs/swagger';

export class CashDrawerConfigResponseDto {
  @ApiProperty({ example: 50000 })
  defaultOpeningAmount!: number;

  @ApiProperty({ example: 'LKR' })
  currency!: string;

  @ApiProperty({ example: 'Asia/Colombo' })
  timezone!: string;

  @ApiProperty({ example: [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1] })
  denominations!: number[];
}