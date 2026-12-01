import type { CartLineItem } from '../components/POSCart';
import { isRetailLine, isServiceLine } from './posEmployeeAssignment';

export function lineGrossTotal(line: CartLineItem): number {
  return line.unitPrice * line.quantity;
}

/** LKR discount applied to a single service line (clamped to line gross). */
export function clampLineDiscount(line: CartLineItem, amount: number): number {
  const gross = lineGrossTotal(line);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.min(gross, Math.round(amount * 100) / 100);
}

export function effectiveLineDiscount(line: CartLineItem): number {
  return clampLineDiscount(line, line.lineDiscountAmount ?? 0);
}

export function lineNetTotal(line: CartLineItem): number {
  return lineGrossTotal(line) - effectiveLineDiscount(line);
}

export function sumServiceLineDiscounts(lines: CartLineItem[]): number {
  return lines
    .filter(isServiceLine)
    .reduce((acc, line) => acc + effectiveLineDiscount(line), 0);
}

export function sumCartLines(lines: CartLineItem[]): number {
  return lines.reduce((acc, line) => acc + lineNetTotal(line), 0);
}

/** Full cart subtotal (services + retail) used for POS totals and discounts. */
export function cartCheckoutSubtotal(lines: CartLineItem[]): number {
  return sumCartLines(lines);
}

/** @deprecated Use cartCheckoutSubtotal — kept for tests referencing service-only splits */
export function invoiceableCartSubtotal(lines: CartLineItem[]): number {
  return sumCartLines(lines.filter(isServiceLine));
}

export function retailCartSubtotal(lines: CartLineItem[]): number {
  return sumCartLines(lines.filter(isRetailLine));
}

export function hasRetailCartLines(lines: CartLineItem[]): boolean {
  return lines.some(isRetailLine);
}