import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ description: 'Username or email address', example: 'admin' })
  @IsString()
  @IsNotEmpty({ message: 'Username or email is required' })
  username!: string;

  @ApiProperty({ description: 'Account password', example: 'P@ssw0rd123!' })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password!: string;
}

