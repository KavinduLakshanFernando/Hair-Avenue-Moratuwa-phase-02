import {
  formatBarcodeSegment,
  formatStructuredUnitBarcode,
  isLegacyHaRuUnitCode,
} from './structured-unit-barcode.util';

describe('structured-unit-barcode.util', () => {
  it('pads minimum widths', () => {
    expect(formatBarcodeSegment(1, 4)).toBe('0001');
    expect(formatBarcodeSegment(42, 6)).toBe('000042');
  });

  it('expands beyond minimum width', () => {
    expect(formatBarcodeSegment(10000, 4)).toBe('10000');
    expect(formatBarcodeSegment(1000000, 6)).toBe('1000000');
  });

  it('formats full structured barcode', () => {
    expect(formatStructuredUnitBarcode(1, 1, 2, 3)).toBe('0001-0001-0002-000003');
    expect(formatStructuredUnitBarcode(12, 34, 56, 789)).toBe('0012-0034-0056-000789');
  });

  it('detects legacy HA-RU codes', () => {
    expect(isLegacyHaRuUnitCode('HA-RU-00000001')).toBe(true);
    expect(isLegacyHaRuUnitCode('0001-0001-0001-000001')).toBe(false);
  });
});