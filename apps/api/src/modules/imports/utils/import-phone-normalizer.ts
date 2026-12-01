/**
 * Lenient Sri Lankan mobile normalization for bulk Excel imports.
 * Excel numeric cells often drop leading zeros (9 or 8 digit remnants).
 */
export function normalizeImportPhone(rawPhone: unknown): string | null {
  if (rawPhone === null || rawPhone === undefined || rawPhone === '') return null;
  let str = String(rawPhone).replace(/[^0-9]/g, '');
  if (!str) return null;

  // 8-digit legacy rows (e.g. 71324437) → 0771324437
  if (str.length === 8 && str.startsWith('7')) {
    str = `07${str}`;
  }

  // 9-digit without leading 0 (e.g. 772994851) → 0772994851
  if (str.length === 9 && str.startsWith('7')) {
    str = `0${str}`;
  }

  if (str.startsWith('94') && str.length === 11) {
    str = `0${str.slice(2)}`;
  }

  if (str.length === 10 && str.startsWith('0')) {
    return str;
  }

  return null;
}