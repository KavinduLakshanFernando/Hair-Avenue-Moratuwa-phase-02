import { describe, it, expect } from 'vitest';
import {
  autoBalanceMixedSplit,
  cardPortionForCash,
  cashPortionForCard,
  splitAllocationsMatchTotal,
} from '@/features/pos/utils/posSplitTender';

describe('posSplitTender', () => {
  it('auto-balances card when cash is reduced (5000 → 3000 + 2000)', () => {
    expect(cardPortionForCash(5000, 3000)).toBe('2000.00');
    expect(splitAllocationsMatchTotal(5000, 3000, 2000)).toBe(true);
  });

  it('auto-balances cash when card is edited', () => {
    expect(cashPortionForCard(5000, 1500)).toBe('3500.00');
  });

  it('clamps portions within total due', () => {
    expect(cardPortionForCash(5000, 6000)).toBe('0.00');
    expect(cashPortionForCard(5000, 6000)).toBe('0.00');
  });

  it('auto-fills bank when cash and card are set on a 3-way split', () => {
    const methods = ['CASH', 'CARD', 'BANK_TRANSFER'] as const;
    expect(
      autoBalanceMixedSplit(10000, [...methods], 'CASH', '4000', '3000', '0.00'),
    ).toEqual({ bank: '3000.00' });
    expect(
      autoBalanceMixedSplit(10000, [...methods], 'CARD', '4000', '2500', '0.00'),
    ).toEqual({ bank: '3500.00' });
    expect(splitAllocationsMatchTotal(10000, 4000, 2500, 3500)).toBe(true);
  });
});