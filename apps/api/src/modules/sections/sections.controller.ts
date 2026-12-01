import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  Req,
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
import { SectionsService } from './sections.service';
import {
  UpdateSectionDto,
  ToggleSectionStatusDto,
  SectionResponseDto,
} from './dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Sections')
@ApiBearerAuth()
@Controller('sections')
export class SectionsController {
  constructor(private readonly sectionsService: SectionsService) {}

  @Get()
  @RequirePermissions('sections.read')
  @ApiOperation({
    summary: 'List salon business sections',
    description: 'Retrieve canonical business sections: Gents, Ladies, Weddings, Retail.',
  })
  @ApiQuery({
    name: 'isActive',
    required: false,
    type: Boolean,
    description: 'Filter sections by active status',
  })
  @ApiResponse({
    status: 200,
    description: 'List of business sections',
    type: [SectionResponseDto],
  })
  async findAll(@Query('isActive') isActive?: string): Promise<SectionResponseDto[]> {
    const activeBool = isActive !== undefined ? isActive === 'true' : undefined;
    return this.sectionsService.findAll({ isActive: activeBool });
  }

  @Get(':id')
  @RequirePermissions('sections.read')
  @ApiOperation({
    summary: 'Get business section by ID',
    description: 'Retrieve detailed information for a business section including counts of categories, services, and assigned employees.',
  })
  @ApiResponse({
    status: 200,
    description: 'Section details',
    type: SectionResponseDto,
  })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<SectionResponseDto> {
    return this.sectionsService.findById(id);
  }

  @Patch(':id')
  @RequirePermissions('sections.manage')
  @ApiOperation({
    summary: 'Update section configuration',
    description: 'Modify display name and description of a business section.',
  })
  @ApiResponse({
    status: 200,
    description: 'Section updated successfully',
    type: SectionResponseDto,
  })
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateSectionDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<SectionResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.sectionsService.update(id, dto, actor.id, {
      ipAddress,
      userAgent,
    });
  }

  @Patch(':id/status')
  @RequirePermissions('sections.manage')
  @ApiOperation({
    summary: 'Toggle business section active status',
    description: 'Activate or deactivate a business section.',
  })
  @ApiResponse({
    status: 200,
    description: 'Section status updated successfully',
    type: SectionResponseDto,
  })
  async toggleStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ToggleSectionStatusDto,
    @CurrentUser() actor: CurrentUserDto,
    @Req() req: Request,
  ): Promise<SectionResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.sectionsService.toggleStatus(id, dto.isActive, actor.id, {
      ipAddress,
      userAgent,
    });
  }
}

