import { normalizeImportPhone } from './import-phone-normalizer';

describe('normalizeImportPhone', () => {
  it('normalizes 9-digit Excel mobiles', () => {
    expect(normalizeImportPhone('772994851')).toBe('0772994851');
    expect(normalizeImportPhone(772994851)).toBe('0772994851');
  });

  it('normalizes 8-digit legacy fragments from spreadsheets', () => {
    expect(normalizeImportPhone('71324437')).toBe('0771324437');
    expect(normalizeImportPhone('72994851')).toBe('0772994851');
  });

  it('keeps 10-digit local numbers', () => {
    expect(normalizeImportPhone('0771234567')).toBe('0771234567');
  });

  it('rejects too-short numbers', () => {
    expect(normalizeImportPhone('12345')).toBeNull();
  });
});