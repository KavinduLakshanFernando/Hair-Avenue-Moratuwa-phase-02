import { ProductType } from '@prisma/client';
import { deriveProductStockLifecycle } from './product-stock-lifecycle.util';

describe('deriveProductStockLifecycle', () => {
  const base = {
    productType: 'RETAIL' as ProductType,
    isActive: true,
    currentStock: 10,
    minStockLevel: 5,
    barcode: '8901234567890',
    movementCount: 2,
    openingStockRecorded: true,
  };

  it('marks new retail SKU awaiting opening stock', () => {
    const result = deriveProductStockLifecycle({
      ...base,
      currentStock: 0,
      movementCount: 0,
      openingStockRecorded: false,
    });
    expect(result.status).toBe('AWAITING_OPENING_STOCK');
    expect(result.posSellable).toBe(false);
    expect(result.requiresOpeningStock).toBe(true);
  });

  it('allows POS when stocked retail SKU is active', () => {
    const result = deriveProductStockLifecycle(base);
    expect(result.status).toBe('IN_STOCK');
    expect(result.posSellable).toBe(true);
  });

  it('blocks salon-use SKUs from retail POS', () => {
    const result = deriveProductStockLifecycle({
      ...base,
      productType: 'SALON_USE',
    });
    expect(result.posSellable).toBe(false);
  });
});