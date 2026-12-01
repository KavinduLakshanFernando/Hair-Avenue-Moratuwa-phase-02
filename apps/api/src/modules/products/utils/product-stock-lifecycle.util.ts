import { InventoryMovementType, ProductType } from '@prisma/client';

export type ProductStockLifecycleStatus =
  | 'CATALOG_ONLY'
  | 'AWAITING_OPENING_STOCK'
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'INACTIVE';

export interface ProductStockLifecycleInput {
  productType: ProductType;
  isActive: boolean;
  currentStock: number;
  minStockLevel: number;
  barcode: string | null;
  movementCount: number;
  openingStockRecorded: boolean;
}

export interface ProductStockLifecycleResult {
  status: ProductStockLifecycleStatus;
  posSellable: boolean;
  requiresOpeningStock: boolean;
  hasCatalogBarcode: boolean;
  movementCount: number;
  hints: string[];
}

export function deriveProductStockLifecycle(input: ProductStockLifecycleInput): ProductStockLifecycleResult {
  const hints: string[] = [];
  const hasCatalogBarcode = Boolean(input.barcode?.trim());
  const requiresOpeningStock = !input.openingStockRecorded && input.movementCount === 0;

  if (!input.isActive) {
    return {
      status: 'INACTIVE',
      posSellable: false,
      requiresOpeningStock,
      hasCatalogBarcode,
      movementCount: input.movementCount,
      hints: ['Product is inactive in the catalog.'],
    };
  }

  if (input.productType !== 'RETAIL') {
    hints.push('Salon-use products are not sold at retail POS.');
    return {
      status: input.currentStock > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
      posSellable: false,
      requiresOpeningStock,
      hasCatalogBarcode,
      movementCount: input.movementCount,
      hints,
    };
  }

  if (input.movementCount === 0 && input.currentStock <= 0) {
    hints.push('Register opening stock before retail sale.');
    if (!hasCatalogBarcode) {
      hints.push('Assign or generate a SKU barcode for scanner lookup.');
    }
    return {
      status: 'AWAITING_OPENING_STOCK',
      posSellable: false,
      requiresOpeningStock: true,
      hasCatalogBarcode,
      movementCount: input.movementCount,
      hints,
    };
  }

  if (input.currentStock <= 0) {
    return {
      status: 'OUT_OF_STOCK',
      posSellable: false,
      requiresOpeningStock: false,
      hasCatalogBarcode,
      movementCount: input.movementCount,
      hints: ['No sellable quantity on hand.'],
    };
  }

  const isLow = input.currentStock <= input.minStockLevel;
  if (isLow) {
    hints.push('Stock is at or below the reorder threshold.');
  }

  if (!hasCatalogBarcode) {
    hints.push('Barcode missing; POS scan will rely on SKU lookup until assigned.');
  }

  return {
    status: isLow ? 'LOW_STOCK' : 'IN_STOCK',
    posSellable: true,
    requiresOpeningStock: false,
    hasCatalogBarcode,
    movementCount: input.movementCount,
    hints,
  };
}

export const OPENING_STOCK_MOVEMENT = InventoryMovementType.OPENING_STOCK;