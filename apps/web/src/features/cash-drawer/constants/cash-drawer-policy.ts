export const DEFAULT_CASH_DRAWER_POLICY = {
  defaultOpeningAmount: 50_000,
  currency: 'LKR',
  timezone: 'Asia/Colombo',
  denominations: [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1] as number[],
};

export type CashDrawerPolicy = typeof DEFAULT_CASH_DRAWER_POLICY;

export function sumDenominationMap(
  breakdown: Record<string, number>,
  denominations: number[],
): number {
  let total = 0;
  for (const d of denominations) {
    const qty = Number(breakdown[String(d)] ?? 0);
    if (!Number.isFinite(qty) || qty < 0 || !Number.isInteger(qty)) return 0;
    total += d * qty;
  }
  return Math.round(total * 100) / 100;
}

/** Omit breakdown when loose "other" cash is used or note totals do not match counted amount (API validates match). */
export function buildClosingDenominationBreakdownPayload(
  breakdown: Record<string, number>,
  denominations: number[],
  countedTotal: number,
  looseOtherAmount = 0,
  tolerance = 0.02,
): Record<string, number> | undefined {
  if (looseOtherAmount > tolerance) {
    return undefined;
  }
  const filtered = Object.fromEntries(
    Object.entries(breakdown).filter(([, qty]) => Number(qty) > 0),
  );
  if (Object.keys(filtered).length === 0) {
    return undefined;
  }
  const fromNotes = sumDenominationMap(filtered, denominations);
  if (Math.abs(fromNotes - countedTotal) > tolerance) {
    return undefined;
  }
  return filtered;
}