import { describe, it, expect } from 'vitest';
import { sumDenominationMap } from '@/features/cash-drawer/constants/cash-drawer-policy';

describe('sumDenominationMap', () => {
  it('calculates LKR denomination total', () => {
    const denominations = [5000, 1000, 100];
    expect(sumDenominationMap({ '5000': 10, '100': 0 }, denominations)).toBe(50000);
  });
});