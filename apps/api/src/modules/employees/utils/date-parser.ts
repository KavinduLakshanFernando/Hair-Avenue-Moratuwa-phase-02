/**
 * Date parsing utility for Hair Avenue employee CSV/Excel bulk imports.
 * Never silently converts invalid dates. Returns null on failure.
 */
export interface ParseDateResult {
  date: Date | null;
  isValid: boolean;
  isAmbiguous: boolean;
  error?: string;
}

export function parseImportDate(
  rawVal: any,
  dateFormatHint?: string,
): ParseDateResult {
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    return { date: null, isValid: true, isAmbiguous: false };
  }

  // If already a Date object (e.g. XLSX cellDates: true)
  if (rawVal instanceof Date) {
    if (isNaN(rawVal.getTime())) {
      return { date: null, isValid: false, isAmbiguous: false, error: 'Invalid calendar date' };
    }
    return { date: rawVal, isValid: true, isAmbiguous: false };
  }

  // If numeric Excel serial number (e.g. 44562)
  if (typeof rawVal === 'number') {
    if (rawVal < 1 || rawVal > 100000) {
      return { date: null, isValid: false, isAmbiguous: false, error: `Invalid date serial number: ${rawVal}` };
    }
    // Excel epoch conversion: Jan 1 1900 with leap year bug offset
    const date = new Date(Math.round((rawVal - 25569) * 86400 * 1000));
    if (isNaN(date.getTime())) {
      return { date: null, isValid: false, isAmbiguous: false, error: 'Invalid calendar date from serial' };
    }
    return { date, isValid: true, isAmbiguous: false };
  }

  const str = String(rawVal).trim();
  if (!str) {
    return { date: null, isValid: true, isAmbiguous: false };
  }

  // Check ISO format YYYY-MM-DD
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:T.*)?$/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    return validateDateParts(year, month, day);
  }

  // Delimited patterns like DD/MM/YYYY or MM/DD/YYYY
  const delimiterMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (delimiterMatch) {
    let p1 = parseInt(delimiterMatch[1], 10);
    let p2 = parseInt(delimiterMatch[2], 10);
    let rawYear = parseInt(delimiterMatch[3], 10);
    const year = rawYear < 100 ? (rawYear < 50 ? 2000 + rawYear : 1900 + rawYear) : rawYear;

    // Check hint
    const hint = dateFormatHint?.toUpperCase();
    if (hint === 'MM/DD/YYYY' || hint === 'MM-DD-YYYY') {
      return validateDateParts(year, p1, p2);
    }
    if (hint === 'DD/MM/YYYY' || hint === 'DD-MM-YYYY') {
      return validateDateParts(year, p2, p1);
    }

    // Heuristics if no explicit hint:
    // If p1 > 12 and p2 <= 12 -> DD/MM/YYYY
    if (p1 > 12 && p2 <= 12) {
      return validateDateParts(year, p2, p1);
    }
    // If p2 > 12 and p1 <= 12 -> MM/DD/YYYY
    if (p2 > 12 && p1 <= 12) {
      return validateDateParts(year, p1, p2);
    }

    // Both <= 12 -> Ambiguous!
    // Default to Sri Lankan convention DD/MM/YYYY, but mark ambiguous
    const res = validateDateParts(year, p2, p1);
    return { ...res, isAmbiguous: true };
  }

  // Fallback try standard Date.parse
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return { date: parsed, isValid: true, isAmbiguous: false };
  }

  return { date: null, isValid: false, isAmbiguous: false, error: `Unparseable date: "${str}"` };
}

function validateDateParts(year: number, month: number, day: number): ParseDateResult {
  if (month < 1 || month > 12) {
    return { date: null, isValid: false, isAmbiguous: false, error: `Invalid month: ${month}` };
  }
  if (day < 1 || day > 31) {
    return { date: null, isValid: false, isAmbiguous: false, error: `Invalid day: ${day}` };
  }
  if (year < 1950 || year > 2100) {
    return { date: null, isValid: false, isAmbiguous: false, error: `Year out of range: ${year}` };
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  // Check if calendar rolled over (e.g. Feb 31 -> Mar 3)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { date: null, isValid: false, isAmbiguous: false, error: `Invalid calendar date: ${year}-${month}-${day}` };
  }

  return { date, isValid: true, isAmbiguous: false };
}
