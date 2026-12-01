export function padBarcodeSegment(value: number, minDigits: number): string {
  const s = String(value);
  return s.length >= minDigits ? s : s.padStart(minDigits, '0');
}

/** Product-level unit barcode prefix (last segment assigned per physical unit on receive). */
export function formatProductUnitBarcodePrefix(
  categoryCode: number,
  brandCode: number,
  productCode: number,
): string {
  return [
    padBarcodeSegment(categoryCode, 4),
    padBarcodeSegment(brandCode, 4),
    padBarcodeSegment(productCode, 4),
    '······',
  ].join('-');
}