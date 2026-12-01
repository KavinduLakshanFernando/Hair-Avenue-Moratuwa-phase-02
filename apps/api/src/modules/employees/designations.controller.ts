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
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { DesignationsService } from './designations.service';
import {
  CreateDesignationDto,
  UpdateDesignationDto,
  ToggleDesignationStatusDto,
  DesignationResponseDto,
} from './dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Designations')
@ApiBearerAuth()
@Controller('designations')
export class DesignationsController {
  constructor(private readonly designationsService: DesignationsService) {}

  @Get()
  @RequirePermissions('employees.read')
  @ApiOperation({
    summary: 'List all employee designations',
    description: 'Retrieve dynamic employee designations (e.g., Hairdresser, Cashier, Manager).',
  })
  @ApiQuery({
    name: 'isActive',
    required: false,
    type: Boolean,
    description: 'Filter designations by active status',
  })
  @ApiResponse({
    status: 200,
    description: 'List of designations',
    type: [DesignationResponseDto],
  })
  async findAll(@Query('isActive') isActive?: string): Promise<DesignationResponseDto[]> {
    const activeBool = isActive !== undefined ? isActive === 'true' : undefined;
    return this.designationsService.findAll({ isActive: activeBool });
  }

  @Post()
  @RequirePermissions('employees.manage_designations')
  @ApiOperation({
    summary: 'Create a new employee designation',
    description: 'Register a dynamic job designation in the system.',
  })
  @ApiResponse({
    status: 201,
    description: 'Designation created successfully',
    type: DesignationResponseDto,
  })
  async create(
    @Body() dto: CreateDesignationDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<DesignationResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.designationsService.create(dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Get(':id')
  @RequirePermissions('employees.read')
  @ApiOperation({
    summary: 'Get designation by ID',
    description: 'Retrieve detailed information for a specific designation.',
  })
  @ApiResponse({
    status: 200,
    description: 'Designation details',
    type: DesignationResponseDto,
  })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<DesignationResponseDto> {
    return this.designationsService.findById(id);
  }

  @Patch(':id')
  @RequirePermissions('employees.manage_designations')
  @ApiOperation({
    summary: 'Update an existing designation',
    description: 'Modify designation name or description.',
  })
  @ApiResponse({
    status: 200,
    description: 'Designation updated successfully',
    type: DesignationResponseDto,
  })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateDesignationDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<DesignationResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.designationsService.update(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id/status')
  @RequirePermissions('employees.manage_designations')
  @ApiOperation({
    summary: 'Toggle designation active status',
    description: 'Enable or disable a designation from being assigned to employees.',
  })
  @ApiResponse({
    status: 200,
    description: 'Designation status updated',
    type: DesignationResponseDto,
  })
  async toggleStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ToggleDesignationStatusDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<DesignationResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.designationsService.toggleStatus(id, dto.isActive, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('employees.manage_designations')
  @ApiOperation({
    summary: 'Delete a designation',
    description: 'Delete an unreferenced designation. If referenced by any employee or history, deletion is rejected.',
  })
  @ApiResponse({
    status: 204,
    description: 'Designation deleted successfully',
  })
  async delete(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<void> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.designationsService.delete(id, actor.id, {
      ipAddress,
      userAgent,
    });
  }
}

