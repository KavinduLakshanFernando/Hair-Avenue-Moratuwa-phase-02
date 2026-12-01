import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength, IsBoolean, IsArray } from 'class-validator';

export class AdminResetPasswordDto {
  @ApiProperty({
    description: 'New temporary password set by administrator (minimum 8 chars)',
    example: 'TemporaryPass@2026!',
  })
  @IsString()
  @MinLength(8, { message: 'New password must be at least 8 characters long' })
  @IsNotEmpty()
  newPassword!: string;
}

export class ToggleUserStatusDto {
  @ApiProperty({ description: 'New active state', example: false })
  @IsBoolean()
  isActive!: boolean;
}

export class AssignUserRolesDto {
  @ApiProperty({ description: 'Array of role names to set for the user', example: ['CASHIER', 'HAIRDRESSER'] })
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty()
  roles!: string[];
}
