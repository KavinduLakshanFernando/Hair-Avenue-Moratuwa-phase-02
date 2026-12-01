import { ApiProperty } from '@nestjs/swagger';

export class UserResponseDto {
  @ApiProperty({ description: 'User unique ID', example: 'uuid-string' })
  id!: string;

  @ApiProperty({ description: 'Normalized login username', example: 'cashier1' })
  username!: string;

  @ApiProperty({ description: 'User contact email', example: 'cashier1@hairavenue.local' })
  email!: string;

  @ApiProperty({ description: 'Full staff name', example: 'Nimal Perera' })
  fullName!: string;

  @ApiProperty({ description: 'Account active flag', example: true })
  isActive!: boolean;

  @ApiProperty({ description: 'Indicates whether user must change password at next login', example: false })
  isPasswordChangeRequired!: boolean;

  @ApiProperty({ description: 'Optional linked employee ID', example: null, nullable: true })
  employeeId!: string | null;

  @ApiProperty({ description: 'Assigned role names', example: ['CASHIER'] })
  roles!: string[];

  @ApiProperty({ description: 'Creation ISO timestamp', example: '2026-11-05T12:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ description: 'Last update ISO timestamp', example: '2026-11-05T12:00:00.000Z' })
  updatedAt!: string;
}

export class PaginatedUsersDto {
  @ApiProperty({ type: [UserResponseDto] })
  items!: UserResponseDto[];

  @ApiProperty({ description: 'Total records matching query', example: 10 })
  total!: number;

  @ApiProperty({ description: 'Current page', example: 1 })
  page!: number;

  @ApiProperty({ description: 'Items per page', example: 20 })
  limit!: number;

  @ApiProperty({ description: 'Total pages', example: 1 })
  totalPages!: number;
}

