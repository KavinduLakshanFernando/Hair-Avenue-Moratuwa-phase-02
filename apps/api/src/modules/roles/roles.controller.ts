import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { RolesService } from './roles.service';
import {
  RoleResponseDto,
  RoleDetailResponseDto,
  PermissionResponseDto,
} from './dto/role-response.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto, ToggleRoleStatusDto } from './dto/update-role.dto';
import { AssignRolePermissionsDto } from './dto/assign-role-permissions.dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';

@ApiTags('Roles & Permissions')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermissions('roles.read')
  @ApiOperation({
    summary: 'List operational roles',
    description: 'Retrieve all roles with assigned user count and mapped permissions.',
  })
  @ApiQuery({ name: 'search', required: false, description: 'Filter roles by name or description' })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean, description: 'Filter roles by active status' })
  @ApiResponse({
    status: 200,
    description: 'List of operational roles',
    type: [RoleResponseDto],
  })
  async findAllRoles(
    @Query('search') search?: string,
    @Query('isActive') isActive?: boolean,
  ): Promise<RoleResponseDto[]> {
    return this.rolesService.findAllRoles({ search, isActive });
  }

  @Get('permissions')
  @RequirePermissions('roles.read')
  @ApiOperation({
    summary: 'List system permission catalog',
    description: 'Retrieve all registered permissions grouped by functional module.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of permissions',
    type: [PermissionResponseDto],
  })
  async findAllPermissions(): Promise<PermissionResponseDto[]> {
    return this.rolesService.findAllPermissions();
  }

  @Post()
  @RequirePermissions('roles.create')
  @ApiOperation({
    summary: 'Create custom operational role',
    description: 'Provision a custom role with a specific name, description, and permission set.',
  })
  @ApiResponse({
    status: 201,
    description: 'Role created successfully',
    type: RoleResponseDto,
  })
  async createRole(
    @Body() dto: CreateRoleDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ): Promise<RoleResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.rolesService.createRole(dto, actorId, { ipAddress, userAgent });
  }

  @Get(':id')
  @RequirePermissions('roles.read')
  @ApiOperation({
    summary: 'Get role details',
    description: 'Retrieve role metadata, assigned permissions, and assigned staff accounts.',
  })
  @ApiResponse({
    status: 200,
    description: 'Role details with assigned users',
    type: RoleDetailResponseDto,
  })
  async findById(@Param('id') id: string): Promise<RoleDetailResponseDto> {
    return this.rolesService.findById(id);
  }

  @Patch(':id')
  @RequirePermissions('roles.update')
  @ApiOperation({
    summary: 'Update role details',
    description: 'Modify role name and description (custom roles only; system roles cannot be renamed).',
  })
  @ApiResponse({
    status: 200,
    description: 'Updated role metadata',
    type: RoleResponseDto,
  })
  async updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ): Promise<RoleResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.rolesService.updateRole(id, dto, actorId, { ipAddress, userAgent });
  }

  @Patch(':id/status')
  @RequirePermissions('roles.update')
  @ApiOperation({
    summary: 'Toggle role active status',
    description: 'Activate or deactivate a custom role. Inactive roles stop granting permissions to users.',
  })
  @ApiResponse({
    status: 200,
    description: 'Updated role with new active state',
    type: RoleResponseDto,
  })
  async toggleRoleStatus(
    @Param('id') id: string,
    @Body() dto: ToggleRoleStatusDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ): Promise<RoleResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.rolesService.toggleRoleStatus(id, dto.isActive, actorId, { ipAddress, userAgent });
  }

  @Post(':id/permissions')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('roles.manage_permissions')
  @ApiOperation({
    summary: 'Assign permissions to a role',
    description: 'Update the permission catalog mappings for a role.',
  })
  @ApiResponse({
    status: 200,
    description: 'Updated role with newly mapped permissions',
    type: RoleResponseDto,
  })
  async assignPermissions(
    @Param('id') id: string,
    @Body() dto: AssignRolePermissionsDto,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ): Promise<RoleResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.rolesService.assignPermissions(id, dto, actorId, { ipAddress, userAgent });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('roles.update')
  @ApiOperation({
    summary: 'Delete custom role',
    description: 'Delete an unused custom role (custom roles only; roles with assigned users cannot be deleted).',
  })
  @ApiResponse({ status: 200, description: 'Role deleted successfully' })
  async deleteRole(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
    @Req() req: Request,
  ): Promise<{ message: string }> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.rolesService.deleteRole(id, actorId, { ipAddress, userAgent });
  }
}
