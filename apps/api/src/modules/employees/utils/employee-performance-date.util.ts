const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function colomboDayBoundsFromIsoDate(isoDate: string): { start: Date; end: Date; dateKey: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) {
    throw new Error(`Invalid date: ${isoDate}`);
  }
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const date = Number(m[3]);
  const dateKey = `${m[1]}-${m[2]}-${m[3]}`;
  const startColombo = new Date(Date.UTC(year, month, date, 0, 0, 0, 0));
  const endColombo = new Date(Date.UTC(year, month, date, 23, 59, 59, 999));
  return {
    dateKey,
    start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
    end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
  };
}

export function colomboMonthBounds(year: number, month1to12: number): { start: Date; end: Date } {
  const month = month1to12 - 1;
  const startColombo = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const endColombo = new Date(Date.UTC(year, month, lastDay, 23, 59, 59, 999));
  return {
    start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
    end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
  };
}

/** Business date key (YYYY-MM-DD) in Asia/Colombo for a stored UTC instant. */
export function issuedAtToColomboDateKey(issuedAt: Date): string {
  const colombo = new Date(issuedAt.getTime() + COLOMBO_OFFSET_MS);
  const y = colombo.getUTCFullYear();
  const mo = String(colombo.getUTCMonth() + 1).padStart(2, '0');
  const d = String(colombo.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}