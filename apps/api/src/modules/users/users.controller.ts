import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { UserResponseDto, PaginatedUsersDto } from './dto/user-response.dto';
import {
  AdminResetPasswordDto,
  ToggleUserStatusDto,
  AssignUserRolesDto,
} from './dto/reset-password.dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions('users:read')
  @ApiOperation({
    summary: 'List users with pagination and search',
    description: 'Retrieve paginated user accounts with optional search by name, email, or role.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated user list',
    type: PaginatedUsersDto,
  })
  async findAll(@Query() query: UserQueryDto): Promise<PaginatedUsersDto> {
    return this.usersService.findAll(query);
  }

  @Post()
  @RequirePermissions('users:create')
  @ApiOperation({
    summary: 'Create an operational user account',
    description: 'Provision a new user account with initial roles and hashed credentials.',
  })
  @ApiResponse({
    status: 201,
    description: 'User created successfully',
    type: UserResponseDto,
  })
  async create(
    @Body() dto: CreateUserDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<UserResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.usersService.create(dto, actor.id, actor.roles, {
      ipAddress,
      userAgent,
    });
  }

  @Get(':id')
  @RequirePermissions('users:read')
  @ApiOperation({
    summary: 'Get user details by ID',
    description: 'Retrieve detailed information for a specific user account.',
  })
  @ApiResponse({
    status: 200,
    description: 'User details',
    type: UserResponseDto,
  })
  async findById(@Param('id') id: string): Promise<UserResponseDto> {
    return this.usersService.findById(id);
  }

  @Patch(':id')
  @RequirePermissions('users:update')
  @ApiOperation({
    summary: 'Update user account profile',
    description: 'Modify permitted user details such as full name or email.',
  })
  @ApiResponse({
    status: 200,
    description: 'Updated user details',
    type: UserResponseDto,
  })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ): Promise<UserResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.usersService.update(id, dto, actorId, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id/status')
  @RequirePermissions('users:update')
  @ApiOperation({
    summary: 'Activate or deactivate a user account',
    description: 'Toggle account active status. Deactivating revokes all user sessions immediately.',
  })
  @ApiResponse({
    status: 200,
    description: 'Updated user details with new active state',
    type: UserResponseDto,
  })
  async toggleStatus(
    @Param('id') id: string,
    @Body() dto: ToggleUserStatusDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ): Promise<UserResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.usersService.toggleStatus(id, dto.isActive, actorId, {
      ipAddress,
      userAgent,
    });
  }

  @Post(':id/roles')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('roles:assign')
  @ApiOperation({
    summary: 'Assign roles to a user',
    description: 'Set the authorized roles for a user account.',
  })
  @ApiResponse({
    status: 200,
    description: 'User with updated role assignments',
    type: UserResponseDto,
  })
  async assignRoles(
    @Param('id') id: string,
    @Body() dto: AssignUserRolesDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<UserResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.usersService.assignRoles(id, dto.roles, actor.id, actor.roles, {
      ipAddress,
      userAgent,
    });
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('users:reset-password')
  @ApiOperation({
    summary: 'Administrative password reset',
    description: 'Administratively assign a new password to a user and revoke all their sessions.',
  })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  async adminResetPassword(
    @Param('id') id: string,
    @Body() dto: AdminResetPasswordDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ): Promise<{ message: string }> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.usersService.adminResetPassword(id, dto, actorId, {
      ipAddress,
      userAgent,
    });
  }
}
