import {
  buildInternalSkuBarcodeFromSequence,
  computeEan13CheckDigit,
  isValidEan13,
  normalizeRetailBarcode,
  validateRetailBarcodeForStorage,
} from './retail-barcode.util';

describe('retail-barcode.util', () => {
  it('normalizes scanner input', () => {
    expect(normalizeRetailBarcode(' 8901234567890 \n')).toBe('8901234567890');
  });

  it('validates known-good EAN-13', () => {
    const sample = '4006381333931';
    expect(isValidEan13(sample)).toBe(true);
    expect(validateRetailBarcodeForStorage(sample).valid).toBe(true);
  });

  it('rejects invalid EAN-13 check digit', () => {
    const result = validateRetailBarcodeForStorage('5901234123450');
    expect(result.valid).toBe(false);
  });

  it('accepts Code128-style internal codes', () => {
    const result = validateRetailBarcodeForStorage('HA-SHAM-001');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('HA-SHAM-001');
  });

  it('builds internal SKU barcode with valid EAN-13 checksum', () => {
    const code = buildInternalSkuBarcodeFromSequence(10001);
    expect(code).toHaveLength(13);
    expect(isValidEan13(code)).toBe(true);
    expect(computeEan13CheckDigit(code.slice(0, 12))).toBe(code[12]);
  });
});