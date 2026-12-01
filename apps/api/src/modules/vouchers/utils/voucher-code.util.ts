export const BUSINESS_TIMEZONE = 'Asia/Colombo';

export function formatVoucherCode(seq: number | bigint): string {
  const num = typeof seq === 'bigint' ? Number(seq) : seq;
  return String(num).padStart(4, '0');
}

/**
 * Normalizes voucher code entered by users/cashiers:
 * - Strips leading '#' or whitespace
 * - Converts to uppercase
 * - Zero-pads numeric sequences to 4 digits (e.g. '1' -> '0001', '#1' -> '0001')
 */
export function normalizeVoucherCode(code: string): string {
  if (!code) return '';
  const clean = code.trim().replace(/^#+/, '').trim().replace(/\s*-\s*/g, '-').toUpperCase();
  if (/^\d+$/.test(clean) && clean.length < 4) {
    return clean.padStart(4, '0');
  }
  return clean;
}

/**
 * Normalizes and validates manual physical serial number from preprinted voucher book
 */
export function normalizeSerialNumber(serial: string): string {
  return serial.trim().toUpperCase();
}

export function isValidSerialNumber(serial: string): boolean {
  const clean = serial.trim();
  // Validates manual voucher book serial numbers (e.g. 1001, HA-0012, V-5020)
  return clean.length >= 1 && clean.length <= 32 && /^[A-Za-z0-9\-_]+$/.test(clean);
}

/** Vouchers with validityDays = 0 never expire (stored with this sentinel). */
export const VOUCHER_NO_EXPIRY_AT = new Date('9999-12-31T23:59:59.999Z');

export function computeVoucherExpiry(params: {
  validFrom: Date;
  validityDays: number;
  expiryPolicy: 'EXACT_DURATION' | 'END_OF_DAY';
}): Date {
  const { validFrom, validityDays, expiryPolicy } = params;
  if (validityDays === 0) {
    return VOUCHER_NO_EXPIRY_AT;
  }
  if (expiryPolicy === 'EXACT_DURATION') {
    return new Date(validFrom.getTime() + validityDays * 24 * 60 * 60 * 1000);
  }

  // END_OF_DAY: calculate next day 00:00:00.000 in Asia/Colombo (UTC+5:30)
  const offsetMs = 5.5 * 60 * 60 * 1000;
  const colomboTime = new Date(validFrom.getTime() + offsetMs);
  const year = colomboTime.getUTCFullYear();
  const month = colomboTime.getUTCMonth();
  const day = colomboTime.getUTCDate();

  // Start of day in UTC is:
  const startOfDayUtc = Date.UTC(year, month, day) - offsetMs;
  return new Date(startOfDayUtc + (validityDays + 1) * 24 * 60 * 60 * 1000);
}

export function isVoucherExpired(expiresAt: Date | string, now: Date = new Date()): boolean {
  const exp = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  return now.getTime() >= exp.getTime();
}

export function isVoucherRedeemableAt(validFrom: Date | string, expiresAt: Date | string, now: Date = new Date()): {
  redeemable: boolean;
  reason?: string;
} {
  const vf = validFrom instanceof Date ? validFrom : new Date(validFrom);
  const exp = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (now.getTime() < vf.getTime()) {
    return {
      redeemable: false,
      reason: `Voucher is scheduled and not active until ${vf.toISOString()}`,
    };
  }
  if (now.getTime() >= exp.getTime()) {
    return {
      redeemable: false,
      reason: `Voucher expired on ${exp.toISOString()}`,
    };
  }
  return { redeemable: true };
}
