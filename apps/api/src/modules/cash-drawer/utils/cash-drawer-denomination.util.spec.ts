import { sumDenominationBreakdown, assertCountedTotalMatches } from './cash-drawer-denomination.util';

describe('cash-drawer-denomination.util', () => {
  const denominations = [5000, 1000, 100];

  it('sums denomination breakdown', () => {
    expect(sumDenominationBreakdown({ '5000': 10, '1000': 0, '100': 5 }, denominations)).toBe(50500);
  });

  it('asserts counted total matches breakdown', () => {
    expect(() =>
      assertCountedTotalMatches(50500, { '5000': 10, '100': 5 }, denominations),
    ).not.toThrow();
  });
});