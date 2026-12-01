import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { GrnStatus } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { GrnService } from './grn.service';
import {
  CancelGrnDto,
  ConfirmGrnDto,
  CreateGrnDto,
  GrnResponseDto,
  PaginatedGrnResponseDto,
  UpdateGrnDto,
} from './dto/grn.dto';

@ApiTags('Goods Received Notes (GRN)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('grns')
export class GrnController {
  constructor(private readonly grnService: GrnService) {}

  @Post()
  @RequirePermissions('grn.create')
  @ApiOperation({ summary: 'Create a new draft Goods Received Note' })
  @ApiResponse({ status: 201, type: GrnResponseDto })
  async create(
    @Body() dto: CreateGrnDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<GrnResponseDto> {
    return this.grnService.createDraft(dto, user);
  }

  @Get()
  @RequirePermissions('grn.read')
  @ApiOperation({ summary: 'List Goods Received Notes with filtering and pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'supplierId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: GrnStatus })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'fromDate', required: false, type: String })
  @ApiQuery({ name: 'toDate', required: false, type: String })
  @ApiResponse({ status: 200, type: PaginatedGrnResponseDto })
  async list(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('supplierId') supplierId?: string,
    @Query('status') status?: GrnStatus,
    @Query('search') search?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ): Promise<PaginatedGrnResponseDto> {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    return this.grnService.list(pageNum, limitNum, supplierId, status, search, fromDate, toDate);
  }

  @Get(':id')
  @RequirePermissions('grn.read')
  @ApiOperation({ summary: 'Get Goods Received Note details, items, and unit barcodes' })
  @ApiResponse({ status: 200, type: GrnResponseDto })
  async getById(@Param('id') id: string): Promise<GrnResponseDto> {
    return this.grnService.getById(id);
  }

  @Patch(':id')
  @RequirePermissions('grn.create')
  @ApiOperation({ summary: 'Update a draft Goods Received Note' })
  @ApiResponse({ status: 200, type: GrnResponseDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateGrnDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<GrnResponseDto> {
    return this.grnService.updateDraft(id, dto, user);
  }

  @Post(':id/confirm')
  @RequirePermissions('grn.confirm')
  @ApiOperation({
    summary: 'Confirm a Goods Received Note, post stock movements, and mint retail unit barcodes',
  })
  @ApiResponse({ status: 200, type: GrnResponseDto })
  async confirm(
    @Param('id') id: string,
    @Body() dto: ConfirmGrnDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<GrnResponseDto> {
    return this.grnService.confirm(id, dto, user);
  }

  @Post(':id/cancel')
  @RequirePermissions('grn.cancel')
  @ApiOperation({ summary: 'Cancel a draft Goods Received Note' })
  @ApiResponse({ status: 200, type: GrnResponseDto })
  async cancel(
    @Param('id') id: string,
    @Body() dto: CancelGrnDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<GrnResponseDto> {
    return this.grnService.cancelDraft(id, dto, user);
  }
}
