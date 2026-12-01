import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InventoryMovementType, StockAdjustmentType } from '@prisma/client';
import { ProductResponseDto } from '@/modules/products/dto/product-response.dto';

export class ProductBriefDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'SHAM-001' })
  sku!: string;

  @ApiProperty({ example: "L'Oréal Expert Absolut Repair Shampoo 250ml" })
  name!: string;
}

export class OperatorBriefDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'kasun.sk' })
  username!: string;

  @ApiProperty({ example: 'Kasun Stockkeeper' })
  fullName!: string;
}

export class InventoryMovementResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'MOV-00001' })
  movementNumber!: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  productId!: string;

  @ApiProperty({ type: ProductBriefDto })
  product!: ProductBriefDto;

  @ApiProperty({ enum: InventoryMovementType, example: InventoryMovementType.ADJUSTMENT_IN })
  movementType!: InventoryMovementType;

  @ApiProperty({ example: 10, description: 'Absolute quantity magnitude' })
  quantity!: number;

  @ApiProperty({ example: 10, description: 'Signed net change (+ or -)' })
  quantityDelta!: number;

  @ApiProperty({ example: 25, description: 'Stock balance before movement' })
  balanceBefore!: number;

  @ApiProperty({ example: 35, description: 'Stock balance after movement' })
  balanceAfter!: number;

  @ApiProperty({ example: 'STOCK_ADJUSTMENT' })
  sourceType!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'ADJ-00001',
  })
  sourceReference?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 3200.0,
  })
  unitCost?: number | null;

  @ApiProperty({ example: 'Restock discrepancy correction' })
  reason!: string;

  @ApiProperty({ type: OperatorBriefDto })
  operator!: OperatorBriefDto;

  @ApiProperty({ example: '2026-11-09T08:00:00.000Z' })
  createdAt!: string;
}

export class PaginatedInventoryMovementsResponseDto {
  @ApiProperty({ type: [InventoryMovementResponseDto] })
  items!: InventoryMovementResponseDto[];

  @ApiProperty({ example: 45 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 3 })
  totalPages!: number;
}

export class StockAdjustmentResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'ADJ-00001' })
  adjustmentNumber!: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  productId!: string;

  @ApiProperty({ type: ProductBriefDto })
  product!: ProductBriefDto;

  @ApiProperty({ enum: StockAdjustmentType, example: StockAdjustmentType.DECREASE })
  type!: StockAdjustmentType;

  @ApiProperty({ example: 3 })
  quantity!: number;

  @ApiProperty({ example: 30 })
  systemStock!: number;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 27,
  })
  physicalStock?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: -3,
  })
  variance?: number | null;

  @ApiProperty({ example: 'Damaged bottles removed' })
  reason!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Dropped during stocking',
  })
  notes?: string | null;

  @ApiProperty({ type: OperatorBriefDto })
  operator!: OperatorBriefDto;

  @ApiProperty({ example: 'MOV-00001' })
  movementNumber!: string;

  @ApiProperty({ example: 27, description: 'Resulting balance after adjustment' })
  currentStock!: number;

  @ApiProperty({ example: '2026-11-09T08:00:00.000Z' })
  createdAt!: string;
}

export class StockDashboardSummaryDto {
  @ApiProperty({ example: 45, description: 'Total active registered SKUs' })
  totalSkus!: number;

  @ApiProperty({ example: 38, description: 'SKUs with positive stock' })
  inStockSkus!: number;

  @ApiProperty({ example: 4, description: 'SKUs at or below reorder threshold' })
  lowStockSkus!: number;

  @ApiProperty({ example: 3, description: 'SKUs with zero stock' })
  outOfStockSkus!: number;

  @ApiProperty({ example: 420, description: 'Total physical units across all SKUs' })
  totalUnitsInStock!: number;

  @ApiPropertyOptional({ example: 420, description: 'Total minted serialized physical units' })
  totalSerializedUnits?: number;

  @ApiProperty({
    example:
      'Total units represent aggregate physical quantities across all SKUs and must not be interpreted as an inventory financial valuation (TBD-011).',
  })
  disclaimer!: string;

  @ApiProperty({ type: [ProductResponseDto] })
  lowStockProducts!: ProductResponseDto[];

  @ApiProperty({ type: [InventoryMovementResponseDto] })
  recentMovements!: InventoryMovementResponseDto[];
}
