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
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { RetailBrandsService } from './retail-brands.service';
import {
  CreateRetailBrandDto,
  RetailBrandResponseDto,
  UpdateRetailBrandDto,
} from './dto/retail-brand.dto';

@ApiTags('Retail Brands')
@ApiBearerAuth()
@Controller('retail-brands')
export class RetailBrandsController {
  constructor(private readonly service: RetailBrandsService) {}

  @Get()
  @RequirePermissions('retail_brands.read', 'products.read')
  async list(
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
  ): Promise<RetailBrandResponseDto[]> {
    const active = isActive === undefined ? undefined : isActive === 'true';
    return this.service.findAll(search, active);
  }

  @Get(':id')
  @RequirePermissions('retail_brands.read')
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<RetailBrandResponseDto> {
    return this.service.findById(id);
  }

  @Post()
  @RequirePermissions('retail_brands.manage')
  async create(
    @Body() dto: CreateRetailBrandDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<RetailBrandResponseDto> {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @RequirePermissions('retail_brands.manage')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRetailBrandDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<RetailBrandResponseDto> {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @RequirePermissions('retail_brands.manage')
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<{ success: boolean; message: string }> {
    return this.service.delete(id, user);
  }

  @Post(':id/logo')
  @RequirePermissions('retail_brands.manage')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload retail brand logo image' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  async uploadLogo(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: CurrentUserDto,
    @Req() req: Request,
  ): Promise<RetailBrandResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.service.uploadLogo(id, file, user, { ipAddress, userAgent });
  }

  @Delete(':id/logo')
  @RequirePermissions('retail_brands.manage')
  @ApiOperation({ summary: 'Remove retail brand logo' })
  async removeLogo(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<RetailBrandResponseDto> {
    return this.service.removeLogo(id, user);
  }
}