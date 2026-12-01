import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductStockLifecycleStatus } from '../utils/product-stock-lifecycle.util';

export class ProductStockLifecycleResponseDto {
  @ApiProperty({ example: 'prod-uuid-1' })
  productId!: string;

  @ApiProperty({ example: 'SHAM-001' })
  sku!: string;

  @ApiProperty({
    enum: ['CATALOG_ONLY', 'AWAITING_OPENING_STOCK', 'IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'INACTIVE'],
  })
  status!: ProductStockLifecycleStatus;

  @ApiProperty({ description: 'Whether quantity retail POS may sell this SKU today' })
  posSellable!: boolean;

  @ApiProperty()
  requiresOpeningStock!: boolean;

  @ApiProperty()
  hasCatalogBarcode!: boolean;

  @ApiProperty({ example: 4 })
  movementCount!: number;

  @ApiProperty({ type: [String] })
  hints!: string[];

  @ApiPropertyOptional({ description: 'Serialized unit stock metrics when units exist' })
  serializedMetrics?: {
    physicalOnHand: number;
    availableStock: number;
    reservedStock: number;
    unverifiedStock: number;
    usesSerializedUnits: boolean;
  };
}