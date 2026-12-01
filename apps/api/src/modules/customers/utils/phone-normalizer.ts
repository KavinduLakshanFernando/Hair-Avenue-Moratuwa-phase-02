/**
 * Phone number normalization utility for Hair Avenue.
 * Canonical format: E.164 (+<country_code><digits>).
 *
 * Rules:
 * 1. Strips all visual separators: spaces, hyphens, brackets, dots.
 * 2. Converts international call prefix '00' to '+'.
 * 3. Handles Sri Lankan mobile and landline patterns:
 *    - 10-digit local starting with '0' (e.g. 0771234567) -> +94771234567
 *    - 11-digit starting with '94' without plus (e.g. 94771234567) -> +94771234567
 *    - Erroneous leading 0 after country code (e.g. +940771234567) -> +94771234567
 * 4. Preserves valid international E.164 numbers (+1, +44, +61, +971, etc.) between 7 and 15 digits.
 */
export function normalizePhoneNumber(rawPhone: string): {
  isValid: boolean;
  normalized?: string;
  errorMessage?: string;
} {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return { isValid: false, errorMessage: 'Phone number is required.' };
  }

  // Trim whitespace
  const trimmed = rawPhone.trim();

  // Strip spaces, dashes, dots, parentheses
  let cleaned = trimmed.replace(/[\s\-().]/g, '');

  if (!cleaned) {
    return { isValid: false, errorMessage: 'Phone number cannot be empty.' };
  }

  // Convert international dial prefix '00' to '+'
  if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.slice(2);
  }

  // Case A: Starts with '+94'
  if (cleaned.startsWith('+94')) {
    let digits = cleaned.slice(3);
    // Remove erroneous leading zero (e.g. +940771234567 -> +94771234567)
    if (digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    // Sri Lankan national numbers are 9 digits
    if (!/^\d{9}$/.test(digits)) {
      return {
        isValid: false,
        errorMessage: 'Sri Lankan phone numbers must contain 9 digits following +94.',
      };
    }
    return { isValid: true, normalized: `+94${digits}` };
  }

  // Case B: Starts with '94' and has 11 digits (e.g. 94771234567)
  if (/^94\d{9}$/.test(cleaned)) {
    return { isValid: true, normalized: `+${cleaned}` };
  }

  // Case C: Local 10-digit Sri Lankan number starting with '0' (e.g. 0771234567)
  if (/^0\d{9}$/.test(cleaned)) {
    return { isValid: true, normalized: `+94${cleaned.slice(1)}` };
  }

  // Case D: General International E.164 with '+'
  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1);
    if (!/^\d{6,14}$/.test(digits)) {
      return {
        isValid: false,
        errorMessage: 'International phone numbers must contain between 7 and 15 digits including country code.',
      };
    }
    return { isValid: true, normalized: `+${digits}` };
  }

  // Case E: If 9 digits without leading 0 or country code (e.g. 771234567), default to Sri Lanka (+94)
  if (/^\d{9}$/.test(cleaned)) {
    return { isValid: true, normalized: `+94${cleaned}` };
  }

  return {
    isValid: false,
    errorMessage: 'Invalid phone number format. Provide a 10-digit local number (e.g. 0771234567) or international number with country code.',
  };
}

