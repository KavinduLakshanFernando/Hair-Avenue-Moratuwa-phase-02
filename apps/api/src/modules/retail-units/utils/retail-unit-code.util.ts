/** Internal unit human code: HA-RU-00000001 (Code 128 payload matches unitBarcode). */

export function formatRetailUnitCode(sequence: number | bigint): string {
  const n = typeof sequence === 'bigint' ? Number(sequence) : sequence;
  if (!Number.isFinite(n) || n < 1 || n > 99_999_999) {
    throw new Error('Retail unit sequence out of range');
  }
  return `HA-RU-${String(n).padStart(8, '0')}`;
}

export function normalizeUnitBarcodeLookup(raw: string): string {
  return raw.replace(/[\x00-\x1F\x7F]/g, '').trim();
}