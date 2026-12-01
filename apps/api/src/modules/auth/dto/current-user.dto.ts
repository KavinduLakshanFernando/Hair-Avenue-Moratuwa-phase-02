import { ApiProperty } from '@nestjs/swagger';

export class CurrentUserDto {
  @ApiProperty({ description: 'User unique ID', example: 'f81d4fae-7dec-11d0-a765-00a0c91e6bf6' })
  id!: string;

  @ApiProperty({ description: 'Normalized login username', example: 'admin' })
  username!: string;

  @ApiProperty({ description: 'User email address', example: 'admin@hairavenue.local' })
  email!: string;

  @ApiProperty({ description: 'Full user display name', example: 'System Administrator' })
  fullName!: string;

  @ApiProperty({ description: 'Account active status', example: true })
  isActive!: boolean;

  @ApiProperty({ description: 'Assigned role names', example: ['ADMIN'] })
  roles!: string[];

  @ApiProperty({ description: 'Effective permission codes', example: ['users:read', 'users:create'] })
  permissions!: string[];

  @ApiProperty({
    description: 'Flag indicating whether a password change is required on next login',
    example: false,
    required: false,
  })
  isPasswordChangeRequired?: boolean;
}

