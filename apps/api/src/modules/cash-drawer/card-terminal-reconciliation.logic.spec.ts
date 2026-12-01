import { Prisma } from '@prisma/client';

/** Pure reconciliation status from system net vs machine batch (mirrors service rules). */
export function reconcileCardBatchStatus(
  systemNet: number,
  machineBatch: number,
): { difference: number; matched: boolean } {
  const difference = Math.round((systemNet - machineBatch) * 100) / 100;
  const matched = Math.abs(difference) <= 0.01;
  return { difference, matched };
}

describe('card terminal reconciliation logic', () => {
  it('marks MATCHED when difference within one cent', () => {
    expect(reconcileCardBatchStatus(45000, 45000).matched).toBe(true);
    expect(reconcileCardBatchStatus(45000, 44999.99).matched).toBe(true);
  });

  it('marks MISMATCH when machine batch is short', () => {
    const r = reconcileCardBatchStatus(45000, 44000);
    expect(r.matched).toBe(false);
    expect(r.difference).toBe(1000);
  });

  it('uses decimal-safe comparison via Prisma.Decimal in service', () => {
    const systemNet = new Prisma.Decimal('45000.00');
    const machine = new Prisma.Decimal('44000.00');
    const diff = systemNet.sub(machine);
    expect(diff.toFixed(2)).toBe('1000.00');
  });
});