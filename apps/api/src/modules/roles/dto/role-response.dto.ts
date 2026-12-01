import { ApiProperty } from '@nestjs/swagger';

export class PermissionResponseDto {
  @ApiProperty({ example: 'uuid-string' })
  id!: string;

  @ApiProperty({ example: 'users.read' })
  code!: string;

  @ApiProperty({ example: 'View Users' })
  name!: string;

  @ApiProperty({ example: 'View user accounts and profiles', nullable: true })
  description!: string | null;

  @ApiProperty({ example: 'Users & Access' })
  module!: string;
}

export class RoleAssignedUserDto {
  @ApiProperty({ example: 'uuid-string' })
  id!: string;

  @ApiProperty({ example: 'cashier1' })
  username!: string;

  @ApiProperty({ example: 'Sunil Perera' })
  fullName!: string;

  @ApiProperty({ example: 'sunil@hairavenue.local' })
  email!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;
}

export class RoleResponseDto {
  @ApiProperty({ example: 'uuid-string' })
  id!: string;

  @ApiProperty({ example: 'SENIOR_STYLIST' })
  name!: string;

  @ApiProperty({ example: 'Senior salon stylist with supervisor permissions', nullable: true })
  description!: string | null;

  @ApiProperty({ example: false })
  isSystem!: boolean;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: 4 })
  assignedUserCount!: number;

  @ApiProperty({ type: [PermissionResponseDto] })
  permissions!: PermissionResponseDto[];

  @ApiProperty({ example: '2026-11-05T12:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-11-05T12:00:00.000Z' })
  updatedAt!: string;
}

export class RoleDetailResponseDto extends RoleResponseDto {
  @ApiProperty({ type: [RoleAssignedUserDto] })
  users!: RoleAssignedUserDto[];
}
