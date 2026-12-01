import { BadRequestException } from '@nestjs/common';

export type DenominationBreakdown = Record<string, number>;

export function sumDenominationBreakdown(
  breakdown: DenominationBreakdown,
  allowedDenominations: number[],
): number {
  let total = 0;
  for (const [key, qtyRaw] of Object.entries(breakdown)) {
    const denomination = parseInt(key, 10);
    if (!Number.isFinite(denomination) || denomination <= 0) {
      throw new BadRequestException(`Invalid denomination key: ${key}`);
    }
    if (allowedDenominations.length && !allowedDenominations.includes(denomination)) {
      throw new BadRequestException(`Denomination LKR ${denomination} is not permitted.`);
    }
    const qty = Number(qtyRaw);
    if (!Number.isFinite(qty) || qty < 0 || !Number.isInteger(qty)) {
      throw new BadRequestException(`Invalid quantity for denomination ${denomination}.`);
    }
    if (qty > 1_000_000) {
      throw new BadRequestException(`Quantity for denomination ${denomination} exceeds safe limit.`);
    }
    total += denomination * qty;
  }
  return Math.round(total * 100) / 100;
}

export function assertCountedTotalMatches(
  countedTotal: number,
  breakdown: DenominationBreakdown | undefined,
  allowedDenominations: number[],
  tolerance = 0.01,
): void {
  if (!breakdown || Object.keys(breakdown).length === 0) return;
  const fromBreakdown = sumDenominationBreakdown(breakdown, allowedDenominations);
  if (Math.abs(fromBreakdown - countedTotal) > tolerance) {
    throw new BadRequestException(
      `Denomination total (LKR ${fromBreakdown.toFixed(2)}) does not match counted amount (LKR ${countedTotal.toFixed(2)}).`,
    );
  }
}