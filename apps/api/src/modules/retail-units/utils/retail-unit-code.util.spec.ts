import { formatRetailUnitCode, normalizeUnitBarcodeLookup } from './retail-unit-code.util';

describe('retail-unit-code.util', () => {
  it('formats HA-RU code with zero padding', () => {
    expect(formatRetailUnitCode(1)).toBe('HA-RU-00000001');
    expect(formatRetailUnitCode(12345678)).toBe('HA-RU-12345678');
  });

  it('rejects invalid sequence', () => {
    expect(() => formatRetailUnitCode(0)).toThrow();
  });

  it('normalizes barcode input', () => {
    expect(normalizeUnitBarcodeLookup('  HA-RU-00000001 \n')).toBe('HA-RU-00000001');
  });
});