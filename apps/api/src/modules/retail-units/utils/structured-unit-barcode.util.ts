/** Minimum-width numeric segment (expands: 9999 → 10000, 999999 → 1000000). */
export function formatBarcodeSegment(value: number | bigint, minDigits: number): string {
  const n = typeof value === 'bigint' ? value : BigInt(value);
  if (n < 0n) throw new Error('Barcode segment cannot be negative');
  const s = n.toString();
  return s.length >= minDigits ? s : s.padStart(minDigits, '0');
}

/** Structured unit barcode: CCCC-BBBB-PPPP-UUUUUU (minimum widths). */
export function formatStructuredUnitBarcode(
  categoryCode: number,
  brandCode: number,
  productCode: number,
  unitSequence: number | bigint,
): string {
  return [
    formatBarcodeSegment(categoryCode, 4),
    formatBarcodeSegment(brandCode, 4),
    formatBarcodeSegment(productCode, 4),
    formatBarcodeSegment(unitSequence, 6),
  ].join('-');
}

export function isLegacyHaRuUnitCode(code: string): boolean {
  return /^HA-RU-\d+$/i.test(code.trim());
}

export function parseLegacyHaRuSequence(code: string): bigint | null {
  const m = code.trim().match(/^HA-RU-(\d+)$/i);
  if (!m) return null;
  return BigInt(m[1]);
}