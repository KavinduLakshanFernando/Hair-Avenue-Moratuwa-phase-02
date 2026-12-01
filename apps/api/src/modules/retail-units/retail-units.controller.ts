import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { RetailUnitLifecycle } from '@prisma/client';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  RequireAnyPermissions,
  RequirePermissions,
} from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { RetailUnitsService } from './retail-units.service';
import {
  MintRetailUnitsDto,
  MintRetailUnitsResponseDto,
  ProductUnitStockMetricsDto,
  RetailUnitResponseDto,
  TransitionRetailUnitDto,
} from './dto/retail-unit.dto';

@ApiTags('Retail Inventory Units')
@ApiBearerAuth()
@Controller('retail-units')
export class RetailUnitsController {
  constructor(private readonly retailUnitsService: RetailUnitsService) {}

  @Get()
  @RequirePermissions('retail_units.read')
  @ApiOperation({ summary: 'Paginated unit inventory list' })
  async list(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('productId') productId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('brandId') brandId?: string,
    @Query('source') source?: string,
    @Query('lifecycle') lifecycle?: RetailUnitLifecycle,
    @Query('verification') verification?: 'unverified' | 'verified',
    @Query('search') search?: string,
    @CurrentUser() user?: CurrentUserDto,
  ) {
    const canViewCost = user?.permissions?.includes('inventory.view_cost') ?? true;
    return this.retailUnitsService.listUnits({
      page: Number(page) || 1,
      limit: Number(limit) || 25,
      productId,
      categoryId,
      brandId,
      source,
      lifecycle,
      verification,
      search,
      canViewCost,
    });
  }

  @Get('lookup')
  @RequireAnyPermissions(
    'pos:operate',
    'retail_units.read',
    'retail_units.verify',
  )
  @ApiOperation({ summary: 'Lookup one serialized retail unit by Code 128 / unit code' })
  @ApiQuery({ name: 'barcode', required: true })
  @ApiResponse({ status: 200, type: RetailUnitResponseDto })
  async lookup(@Query('barcode') barcode: string): Promise<RetailUnitResponseDto> {
    return this.retailUnitsService.lookupByBarcode(barcode);
  }

  @Get('products/:productId/metrics')
  @RequirePermissions('retail_units.read', 'inventory.read')
  @ApiOperation({ summary: 'Physical on-hand and available stock from serialized units' })
  @ApiResponse({ status: 200, type: ProductUnitStockMetricsDto })
  async productMetrics(
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<ProductUnitStockMetricsDto> {
    return this.retailUnitsService.getProductMetrics(productId);
  }

  @Get(':id')
  @RequirePermissions('retail_units.read')
  @ApiOperation({ summary: 'Get single serialized unit with timeline history' })
  @ApiResponse({ status: 200, type: RetailUnitResponseDto })
  async getById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: CurrentUserDto,
  ): Promise<RetailUnitResponseDto> {
    const canViewCost = user?.permissions?.includes('inventory.view_cost') ?? true;
    return this.retailUnitsService.findById(id, canViewCost);
  }

  @Post('verify')
  @RequirePermissions('retail_units.verify')
  @ApiOperation({ summary: 'Scan-verify unit → VERIFIED_AVAILABLE' })
  async verify(
    @Body() body: { barcode: string; reason?: string },
    @CurrentUser() user: CurrentUserDto,
  ): Promise<RetailUnitResponseDto> {
    return this.retailUnitsService.verifyUnit(
      body.barcode,
      user,
      body.reason?.trim() || 'Physical label verification scan',
    );
  }

  @Post('mint')
  @RequirePermissions('retail_units.manage')
  @ApiOperation({
    summary: 'Mint serialized units (dev/pilot; requires RETAIL_SERIALIZED_INVENTORY_ENABLED)',
  })
  @ApiResponse({ status: 201, type: MintRetailUnitsResponseDto })
  async mint(
    @Body() dto: MintRetailUnitsDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<MintRetailUnitsResponseDto> {
    return this.retailUnitsService.mintUnits(dto, user);
  }

  @Post(':id/transition')
  @RequirePermissions('retail_units.manage')
  @ApiOperation({ summary: 'Transition unit lifecycle with audit history' })
  @ApiResponse({ status: 200, type: RetailUnitResponseDto })
  async transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionRetailUnitDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<RetailUnitResponseDto> {
    return this.retailUnitsService.transitionUnit(id, dto, user);
  }
}