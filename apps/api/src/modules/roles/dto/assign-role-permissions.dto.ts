import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString } from 'class-validator';

export class AssignRolePermissionsDto {
  @ApiProperty({
    description: 'Array of registered permission codes to assign to the role',
    example: ['users.read', 'roles.read', 'services.read'],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  permissions!: string[];
}

