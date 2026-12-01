import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { QuickStockReceiveService } from './quick-stock-receive.service';
import {
  ConfirmQuickReceiveDto,
  CreateQuickReceiveDto,
  QuickReceiveResponseDto,
} from './dto/quick-stock-receive.dto';

@ApiTags('Quick Stock Receive')
@ApiBearerAuth()
@Controller('quick-stock-receive')
export class QuickStockReceiveController {
  constructor(private readonly service: QuickStockReceiveService) {}

  @Get()
  @RequirePermissions('quick_stock_receive.read')
  async list(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<{ items: QuickReceiveResponseDto[]; total: number }> {
    return this.service.list(Number(page) || 1, Number(limit) || 20);
  }

  @Get(':id')
  @RequirePermissions('quick_stock_receive.read')
  async getById(@Param('id', ParseUUIDPipe) id: string): Promise<QuickReceiveResponseDto> {
    return this.service.findById(id);
  }

  @Post()
  @RequirePermissions('quick_stock_receive.create')
  async create(
    @Body() dto: CreateQuickReceiveDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<QuickReceiveResponseDto> {
    return this.service.createDraft(dto, user);
  }

  @Post(':id/post')
  @RequirePermissions('quick_stock_receive.post')
  async post(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmQuickReceiveDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<QuickReceiveResponseDto> {
    return this.service.post(id, dto, user);
  }
}