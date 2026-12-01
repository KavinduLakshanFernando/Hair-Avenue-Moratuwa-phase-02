import { describe, expect, it } from 'vitest';
import { businessDateRangeToIso, resolveBusinessDateRange } from '@/lib/businessDateRange';

describe('businessDateRange', () => {
  it('returns empty range for ALL preset', () => {
    expect(resolveBusinessDateRange({ preset: 'ALL' })).toEqual({});
    expect(businessDateRangeToIso({ preset: 'ALL' })).toEqual({});
  });

  it('returns bounds for THIS_MONTH', () => {
    const { start, end } = resolveBusinessDateRange({ preset: 'THIS_MONTH' });
    expect(start).toBeDefined();
    expect(end).toBeDefined();
    expect(end!.getTime()).toBeGreaterThan(start!.getTime());
  });
});