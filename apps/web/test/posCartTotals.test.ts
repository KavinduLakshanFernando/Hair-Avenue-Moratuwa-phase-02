import { describe, expect, it } from 'vitest';
import type { CartLineItem } from '@/features/pos/components/POSCart';
import {
  cartCheckoutSubtotal,
  clampLineDiscount,
  lineGrossTotal,
  lineNetTotal,
  retailCartSubtotal,
  sumServiceLineDiscounts,
} from '@/features/pos/utils/posCartTotals';

const serviceLine = (price: number): CartLineItem => ({
  id: `svc-${price}`,
  lineKind: 'SERVICE',
  serviceId: 's1',
  serviceCode: 'SVC',
  serviceName: 'Service',
  sectionId: 'sec',
  sectionCode: 'LADIES',
  sectionName: 'Ladies',
  unitPrice: price,
  quantity: 1,
  performerId: 'emp',
});

const retailLine = (price: number): CartLineItem => ({
  id: `ret-${price}`,
  lineKind: 'RETAIL',
  serviceId: '',
  productId: 'p1',
  serviceCode: 'SKU',
  serviceName: 'Product',
  sectionId: 'sec-r',
  sectionCode: 'RETAIL',
  sectionName: 'Retail',
  unitPrice: price,
  quantity: 1,
  performerId: '',
});

describe('posCartTotals', () => {
  it('checkout subtotal includes services and retail', () => {
    const lines = [serviceLine(2500), serviceLine(2000), retailLine(8500)];
    expect(cartCheckoutSubtotal(lines)).toBe(13000);
    expect(retailCartSubtotal(lines)).toBe(8500);
  });

  it('per-service line discounts reduce checkout subtotal and sum for invoice discount', () => {
    const line = { ...serviceLine(3000), lineDiscountAmount: 500 };
    expect(lineGrossTotal(line)).toBe(3000);
    expect(lineNetTotal(line)).toBe(2500);
    expect(clampLineDiscount(line, 5000)).toBe(3000);
    const lines = [line, serviceLine(1000), retailLine(2000)];
    expect(cartCheckoutSubtotal(lines)).toBe(5500);
    expect(sumServiceLineDiscounts(lines)).toBe(500);
  });
});