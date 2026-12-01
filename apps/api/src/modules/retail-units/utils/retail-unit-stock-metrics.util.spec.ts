import { RetailUnitLifecycle } from '@prisma/client';
import { aggregateUnitStockCounts } from './retail-unit-stock-metrics.util';

describe('retail-unit-stock-metrics.util', () => {
  it('counts custody and available separately', () => {
    const counts = aggregateUnitStockCounts(
      [
        { lifecycle: RetailUnitLifecycle.UNVERIFIED, expiryDate: null },
        { lifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE, expiryDate: null },
        { lifecycle: RetailUnitLifecycle.RESERVED, expiryDate: null },
        { lifecycle: RetailUnitLifecycle.SOLD, expiryDate: null },
        { lifecycle: RetailUnitLifecycle.WRITTEN_OFF, expiryDate: null },
      ],
      true,
    );
    expect(counts.physicalOnHand).toBe(3);
    expect(counts.availableStock).toBe(1);
    expect(counts.reservedStock).toBe(1);
    expect(counts.unverifiedStock).toBe(1);
  });

  it('excludes expired-from-available when past expiry', () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const counts = aggregateUnitStockCounts(
      [{ lifecycle: RetailUnitLifecycle.VERIFIED_AVAILABLE, expiryDate: yesterday }],
      true,
    );
    expect(counts.physicalOnHand).toBe(1);
    expect(counts.availableStock).toBe(0);
  });
});