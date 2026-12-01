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
} from '@nestjs/swagger';
import { Request } from 'express';
import { ServiceCategoriesService } from './service-categories.service';
import {
  CreateServiceCategoryDto,
  UpdateServiceCategoryDto,
  ToggleCategoryStatusDto,
  ServiceCategoryQueryDto,
  ServiceCategoryResponseDto,
} from './dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Service Categories')
@ApiBearerAuth()
@Controller('service-categories')
export class ServiceCategoriesController {
  constructor(private readonly categoriesService: ServiceCategoriesService) {}

  @Get()
  @RequirePermissions('service_categories.read')
  @ApiOperation({
    summary: 'List service categories',
    description: 'Retrieve service categories with optional filter by business section, active status, or search term.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of service categories',
    type: [ServiceCategoryResponseDto],
  })
  async findAll(@Query() query: ServiceCategoryQueryDto): Promise<ServiceCategoryResponseDto[]> {
    return this.categoriesService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('service_categories.read')
  @ApiOperation({
    summary: 'Get service category by ID',
    description: 'Retrieve detailed information for a service category including assigned section and service count.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service category details',
    type: ServiceCategoryResponseDto,
  })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ServiceCategoryResponseDto> {
    return this.categoriesService.findById(id);
  }

  @Post()
  @RequirePermissions('service_categories.create')
  @ApiOperation({
    summary: 'Create a new service category',
    description: 'Register a service category under a business section (Gents, Ladies, Weddings). Category names must be unique within their section.',
  })
  @ApiResponse({
    status: 201,
    description: 'Service category created successfully',
    type: ServiceCategoryResponseDto,
  })
  async create(
    @Body() dto: CreateServiceCategoryDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<ServiceCategoryResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.categoriesService.create(dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id')
  @RequirePermissions('service_categories.update')
  @ApiOperation({
    summary: 'Update service category details',
    description: 'Modify name or description of an existing service category.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service category updated successfully',
    type: ServiceCategoryResponseDto,
  })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateServiceCategoryDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<ServiceCategoryResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.categoriesService.update(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id/status')
  @RequirePermissions('service_categories.manage_status')
  @ApiOperation({
    summary: 'Toggle service category active status',
    description: 'Enable or disable a service category. Inactive categories prevent new service selection.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service category status updated successfully',
    type: ServiceCategoryResponseDto,
  })
  async toggleStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ToggleCategoryStatusDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<ServiceCategoryResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.categoriesService.toggleStatus(id, dto.isActive, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('service_categories.update')
  @ApiOperation({
    summary: 'Delete an unreferenced service category',
    description: 'Delete a category with zero services. If referenced by any service, deletion is rejected.',
  })
  @ApiResponse({
    status: 204,
    description: 'Service category deleted successfully',
  })
  async delete(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<void> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.categoriesService.delete(id, actor.id, {
      ipAddress,
      userAgent,
    });
  }
}

