/**
 * Retail product barcode helpers.
 * One barcode identifies one SKU (quantity stock), not individual physical bottles.
 */

const CODE128_PRINTABLE = /^[\x20-\x7E]+$/;
const NUMERIC_BARCODE = /^\d{8,14}$/;

export function normalizeRetailBarcode(raw: string): string {
  return raw.replace(/[\x00-\x1F\x7F]/g, '').trim();
}

export function computeEan13CheckDigit(twelveDigits: string): string {
  if (!/^\d{12}$/.test(twelveDigits)) {
    throw new Error('EAN-13 check digit requires exactly 12 numeric digits');
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = parseInt(twelveDigits[i]!, 10);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  return String((10 - (sum % 10)) % 10);
}

export function isValidEan13(barcode: string): boolean {
  if (!/^\d{13}$/.test(barcode)) return false;
  const check = computeEan13CheckDigit(barcode.slice(0, 12));
  return check === barcode[12];
}

export function isValidEan8(barcode: string): boolean {
  if (!/^\d{8}$/.test(barcode)) return false;
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const digit = parseInt(barcode[i]!, 10);
    sum += i % 2 === 0 ? digit * 3 : digit;
  }
  const check = String((10 - (sum % 10)) % 10);
  return check === barcode[7];
}

/**
 * Accepts manufacturer EAN/UPC numerics or Code 128–safe printable strings (e.g. internal HA-* labels).
 */
export function validateRetailBarcodeForStorage(barcode: string): {
  valid: boolean;
  normalized: string;
  message?: string;
} {
  const normalized = normalizeRetailBarcode(barcode);
  if (!normalized) {
    return { valid: false, normalized: '', message: 'Barcode cannot be empty' };
  }
  if (normalized.length > 60) {
    return { valid: false, normalized, message: 'Barcode cannot exceed 60 characters' };
  }

  if (NUMERIC_BARCODE.test(normalized)) {
    if (normalized.length === 13 && !isValidEan13(normalized)) {
      return { valid: false, normalized, message: 'Invalid EAN-13 check digit' };
    }
    if (normalized.length === 8 && !isValidEan8(normalized)) {
      return { valid: false, normalized, message: 'Invalid EAN-8 check digit' };
    }
    if (normalized.length !== 8 && normalized.length !== 13 && normalized.length < 6) {
      return { valid: false, normalized, message: 'Numeric barcode must be at least 6 digits' };
    }
    return { valid: true, normalized };
  }

  if (!CODE128_PRINTABLE.test(normalized)) {
    return {
      valid: false,
      normalized,
      message: 'Barcode must be printable ASCII (Code 128 compatible) or numeric EAN/UPC',
    };
  }

  return { valid: true, normalized };
}

/** Internal 13-digit EAN-style barcode: prefix 890 + 9-digit sequence body + check digit. */
export function buildInternalSkuBarcodeFromSequence(sequence: number | bigint): string {
  const seq = typeof sequence === 'bigint' ? Number(sequence) : sequence;
  if (!Number.isFinite(seq) || seq < 1 || seq > 999_999_999) {
    throw new Error('Barcode sequence out of allowed range');
  }
  const twelve = `890${String(seq).padStart(9, '0')}`.slice(0, 12);
  return twelve + computeEan13CheckDigit(twelve);
}