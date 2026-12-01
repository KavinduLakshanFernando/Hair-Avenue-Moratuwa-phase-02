import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ServicesService } from './services.service';
import { MediaStorageService } from './media-storage.service';
import {
  CreateServiceDto,
  PaginatedServicesResponseDto,
  ServiceQueryDto,
  ServiceResponseDto,
  ToggleServiceStatusDto,
  UpdateServiceDto,
  UpdateServicePriceDto,
} from './dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Services')
@ApiBearerAuth()
@Controller('services')
export class ServicesController {
  constructor(
    private readonly servicesService: ServicesService,
    private readonly mediaStorageService: MediaStorageService,
  ) {}

  @Get()
  @RequirePermissions('services.read')
  @ApiOperation({
    summary: 'List services with pagination and filters',
    description:
      'Retrieve paginated list of services with filtering by section, category, active status, or search query.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of salon services',
    type: PaginatedServicesResponseDto,
  })
  async findAll(@Query() query: ServiceQueryDto): Promise<PaginatedServicesResponseDto> {
    return this.servicesService.findAll(query);
  }

  @Get(':id')
  @RequirePermissions('services.read')
  @ApiOperation({
    summary: 'Get service details by ID',
    description: 'Retrieve service details including section and category associations.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service details',
    type: ServiceResponseDto,
  })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ServiceResponseDto> {
    return this.servicesService.findById(id);
  }

  @Post()
  @RequirePermissions('services.create')
  @ApiOperation({
    summary: 'Create a new salon service',
    description:
      'Register a new salon service with unique code, name, monetary price, optional duration, and valid section/category.',
  })
  @ApiResponse({
    status: 201,
    description: 'Service created successfully',
    type: ServiceResponseDto,
  })
  async create(
    @Body() dto: CreateServiceDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<ServiceResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.servicesService.create(dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id')
  @RequirePermissions('services.update')
  @ApiOperation({
    summary: 'Update service details',
    description:
      'Update service display name, description, duration, or category within the same section. Prices must be updated via the dedicated price endpoint.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service updated successfully',
    type: ServiceResponseDto,
  })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateServiceDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<ServiceResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.servicesService.update(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id/price')
  @RequirePermissions('services.manage_prices')
  @ApiOperation({
    summary: 'Adjust service monetary price',
    description:
      'Specialized endpoint to update a service base price with change tracking, audit logging, and optional justification reason.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service price revised successfully',
    type: ServiceResponseDto,
  })
  async updatePrice(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateServicePriceDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<ServiceResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.servicesService.updatePrice(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id/status')
  @RequirePermissions('services.manage_status')
  @ApiOperation({
    summary: 'Activate or deactivate a service',
    description: 'Toggle service active status with audit logging. Inactive services cannot be selected in new transactions.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service status updated successfully',
    type: ServiceResponseDto,
  })
  @Patch(':id/status')
  @RequirePermissions('services.manage_status')
  @ApiOperation({
    summary: 'Activate or deactivate a service',
    description: 'Toggle service active status with audit logging. Inactive services cannot be selected in new transactions.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service status updated successfully',
    type: ServiceResponseDto,
  })
  async toggleStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ToggleServiceStatusDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<ServiceResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.servicesService.toggleStatus(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Post(':id/image')
  @RequirePermissions('services.update')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Upload service image thumbnail to DigitalOcean Spaces',
    description:
      'Uploads an image file (JPEG, PNG, WebP up to 5MB) to DigitalOcean Spaces, stores the public URL in the service record, and returns the updated service.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Image file (JPEG, PNG, or WebP)',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Image uploaded and service updated successfully',
    type: ServiceResponseDto,
  })
  async uploadImage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<ServiceResponseDto> {
    const service = await this.servicesService.findById(id);
    const { url } = await this.mediaStorageService.uploadServiceImage(file, service.serviceCode);

    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.servicesService.update(
      id,
      { imageUrl: url },
      actor.id,
      { ipAddress, userAgent },
    );
  }

  @Delete(':id')
  @RequirePermissions('services.delete')
  @ApiOperation({
    summary: 'Delete or deactivate a service',
    description: 'Permanently deletes service if unused, or sets inactive if transaction history exists.',
  })
  @ApiResponse({
    status: 200,
    description: 'Service deleted or deactivated successfully',
  })
  async remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<{ success: boolean; message: string }> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.servicesService.remove(id, actor.id, {
      ipAddress,
      userAgent,
    });
  }
}

