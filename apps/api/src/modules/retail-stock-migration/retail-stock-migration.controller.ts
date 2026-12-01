import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { RetailStockMigrationService } from './retail-stock-migration.service';
import {
  ConfirmMigrationDto,
  CreateMigrationPreviewDto,
  MigrationBatchResponseDto,
  MigrationEligibilityDto,
} from './dto/retail-stock-migration.dto';

@ApiTags('Retail Stock Migration')
@ApiBearerAuth()
@Controller('retail-stock-migration')
export class RetailStockMigrationController {
  constructor(private readonly service: RetailStockMigrationService) {}

  @Get('eligibility/:productId')
  @RequirePermissions('inventory.migrate_legacy.preview', 'inventory.read')
  @ApiOperation({ summary: 'Check whether a RETAIL SKU can be migrated to serialized units' })
  async eligibility(@Param('productId', ParseUUIDPipe) productId: string): Promise<MigrationEligibilityDto> {
    return this.service.getEligibility(productId);
  }

  @Post('preview')
  @RequirePermissions('inventory.migrate_legacy.preview')
  @ApiOperation({ summary: 'Create a draft migration batch (no units until confirm)' })
  async preview(
    @Body() dto: CreateMigrationPreviewDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<MigrationBatchResponseDto> {
    return this.service.createPreview(dto, user);
  }

  @Get('batches/:id')
  @RequirePermissions('inventory.migrate_legacy.preview', 'inventory.read')
  async getBatch(@Param('id', ParseUUIDPipe) id: string): Promise<MigrationBatchResponseDto> {
    return this.service.getBatchById(id);
  }

  @Post('batches/:id/confirm')
  @RequirePermissions('inventory.migrate_legacy.execute')
  @ApiOperation({ summary: 'Confirm legacy conversion — mint units without duplicate stock movement' })
  async confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmMigrationDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<MigrationBatchResponseDto> {
    return this.service.confirm(id, dto, user);
  }
}