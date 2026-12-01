export type CustomerImportRow = {
  fullName: string;
  rawMobile: string;
  gender?: string;
  city?: string | null;
  notes?: string | null;
};

const HEADER_NAME_HINTS = ['name', 'customer', 'client'];
const HEADER_PHONE_HINTS = ['phone', 'mobile', 'contact', 'tel'];

export function isCustomerSpreadsheetHeaderRow(colA: string, colB: string): boolean {
  const a = colA.toLowerCase().trim();
  const b = colB.toLowerCase().trim();
  if (!a && !b) return false;
  const nameLike = HEADER_NAME_HINTS.some((h) => a.includes(h));
  const phoneLike = HEADER_PHONE_HINTS.some((h) => b.includes(h) || a.includes(h));
  return nameLike && (phoneLike || b === '');
}

/** Two-column sheets: column A = full name, column B = mobile (no header row). */
export function parseTwoColumnCustomerMatrix(matrix: unknown[][]): CustomerImportRow[] {
  const rows: CustomerImportRow[] = [];

  for (const raw of matrix) {
    if (!Array.isArray(raw)) continue;
    const colA = cellToString(raw[0]);
    const colB = cellToString(raw[1]);
    if (!colA && !colB) continue;

    if (!colA) {
      continue;
    }
    if (!colB) {
      continue;
    }

    rows.push({
      fullName: colA,
      rawMobile: colB,
    });
  }

  return rows;
}

export function mapKeyedCustomerRow(row: Record<string, unknown>): CustomerImportRow | null {
  const fullName = String(
    row['Customer Name'] ??
      row['Name'] ??
      row['Full Name'] ??
      row['Client Name'] ??
      row['name'] ??
      '',
  ).trim();
  const rawMobile = String(
    row['Mobile Number'] ??
      row['Mobile'] ??
      row['Phone'] ??
      row['Contact Number'] ??
      row['Contact No.'] ??
      row['Contact No'] ??
      '',
  ).trim();
  const rawGender = String(row['Gender'] ?? '').toUpperCase().trim();
  const city = String(row['City'] ?? '').trim() || null;
  const notes = String(row['Notes'] ?? '').trim() || null;

  if (!fullName && !rawMobile) {
    return null;
  }

  return {
    fullName,
    rawMobile,
    gender: rawGender || undefined,
    city,
    notes,
  };
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(Math.trunc(value)) : '';
  }
  return String(value).trim();
}