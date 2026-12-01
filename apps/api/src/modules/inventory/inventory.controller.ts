import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import {
  RegisterOpeningStockDto,
  CreateStockAdjustmentDto,
  ReconcileStockCountDto,
  InventoryMovementFilterDto,
  InventoryMovementResponseDto,
  PaginatedInventoryMovementsResponseDto,
  StockAdjustmentResponseDto,
  StockDashboardSummaryDto,
} from './dto';
import { RequirePermissions } from '@/common/decorators/require-permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

@ApiTags('Retail Inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('dashboard')
  @RequirePermissions('inventory.read')
  @ApiOperation({
    summary: 'Get stock dashboard summary',
    description: 'Retrieve high-level inventory metrics, low-stock alerts, and recent movements.',
  })
  @ApiResponse({
    status: 200,
    description: 'Stock dashboard metrics and low-stock products',
    type: StockDashboardSummaryDto,
  })
  async getDashboardSummary(): Promise<StockDashboardSummaryDto> {
    return this.inventoryService.getDashboardSummary();
  }

  @Get('movements')
  @RequirePermissions('inventory.view_movements')
  @ApiOperation({
    summary: 'View inventory movement history',
    description: 'Inspect the append-only stock movement ledger with search, product, date, and type filters.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated stock movements',
    type: PaginatedInventoryMovementsResponseDto,
  })
  async getMovements(
    @Query() filter: InventoryMovementFilterDto,
  ): Promise<PaginatedInventoryMovementsResponseDto> {
    return this.inventoryService.getMovements(filter);
  }

  @Post('opening-stock')
  @RequirePermissions('inventory.opening_stock')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register initial opening stock',
    description: 'One-time registration of physical stock on hand for existing salon products. Disallowed if movements already exist.',
  })
  @ApiResponse({
    status: 201,
    description: 'Opening stock registered successfully',
    type: InventoryMovementResponseDto,
  })
  async registerOpeningStock(
    @Body() dto: RegisterOpeningStockDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<InventoryMovementResponseDto> {
    return this.inventoryService.registerOpeningStock(dto, user);
  }

  @Post(['adjust', 'adjustments'])
  @RequirePermissions('inventory.adjust')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Record authorized stock adjustment',
    description: 'Post an authorized manual increase or decrease with mandatory reason. Rejects deductions exceeding available stock.',
  })
  @ApiResponse({
    status: 201,
    description: 'Stock adjustment posted successfully',
    type: StockAdjustmentResponseDto,
  })
  async createStockAdjustment(
    @Body() dto: CreateStockAdjustmentDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<StockAdjustmentResponseDto> {
    return this.inventoryService.createStockAdjustment(dto, user);
  }

  @Post('stock-count')
  @RequirePermissions('inventory.stock_count')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Reconcile physical stock count',
    description: 'Compare physical shelf count against system stock at verification point and post audited variance compensation.',
  })
  @ApiResponse({
    status: 201,
    description: 'Stock count reconciled and adjustment posted',
    type: StockAdjustmentResponseDto,
  })
  async reconcileStockCount(
    @Body() dto: ReconcileStockCountDto,
    @CurrentUser() user: CurrentUserDto,
  ): Promise<StockAdjustmentResponseDto> {
    return this.inventoryService.reconcileStockCount(dto, user);
  }
}
