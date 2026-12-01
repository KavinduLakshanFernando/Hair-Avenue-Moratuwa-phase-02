import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { OpeningStockEntriesService } from './opening-stock-entries.service';
import {
  ConfirmOpeningStockEntryDto,
  CreateOpeningStockEntryDto,
  OpeningStockEntryResponseDto,
  PaginatedOpeningStockEntriesDto,
} from './dto/opening-stock-entry.dto';

@ApiTags('Opening Stock Entries')
@ApiBearerAuth()
@Controller('opening-stock-entries')
export class OpeningStockEntriesController {
  constructor(private readonly service: OpeningStockEntriesService) {}

  @Get()
  @RequirePermissions('opening_stock.read')
  @ApiOperation({ summary: 'List opening stock entries' })
  async list(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('productId') productId?: string,
  ): Promise<PaginatedOpeningStockEntriesDto> {
    return this.service.list(Number(page) || 1, Number(limit) || 20, productId);
  }

  @Get(':id')
  @RequirePermissions('opening_stock.read')
  async getById(@Param('id', ParseUUIDPipe) id: string): Promise<OpeningStockEntryResponseDto> {
    return this.service.getById(id);
  }

  @Post()
  @RequirePermissions('opening_stock.create')
  @ApiOperation({ summary: 'Create draft opening stock entry (one product, no units until confirm)' })
  async create(
    @Body() dto: CreateOpeningStockEntryDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<OpeningStockEntryResponseDto> {
    return this.service.createDraft(dto, user);
  }

  @Post(':id/confirm')
  @RequirePermissions('opening_stock.confirm')
  @ApiOperation({ summary: 'Confirm opening stock — atomic units + movement' })
  async confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmOpeningStockEntryDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<OpeningStockEntryResponseDto> {
    return this.service.confirm(id, dto, user);
  }
}