/**
 * Asia/Colombo business-day boundaries for list/report filters (aligned with API payment-date-range.util).
 */
export type BusinessDatePreset =
  | 'ALL'
  | 'TODAY'
  | 'YESTERDAY'
  | 'THIS_WEEK'
  | 'THIS_MONTH'
  | 'CUSTOM';

const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function colomboNow(): Date {
  return new Date(Date.now() + COLOMBO_OFFSET_MS);
}

function colomboDayBounds(year: number, month: number, date: number): { start: Date; end: Date } {
  const startColombo = new Date(Date.UTC(year, month, date, 0, 0, 0, 0));
  const endColombo = new Date(Date.UTC(year, month, date, 23, 59, 59, 999));
  return {
    start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
    end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
  };
}

export function resolveBusinessDateRange(params: {
  preset: BusinessDatePreset;
  customStart?: string;
  customEnd?: string;
}): { start?: Date; end?: Date } {
  const { preset, customStart, customEnd } = params;

  if (preset === 'ALL') {
    return {};
  }

  if (preset === 'CUSTOM') {
    return {
      start: customStart ? new Date(customStart) : undefined,
      end: customEnd ? new Date(`${customEnd}T23:59:59.999`) : undefined,
    };
  }

  const cn = colomboNow();
  const year = cn.getUTCFullYear();
  const month = cn.getUTCMonth();
  const date = cn.getUTCDate();

  if (preset === 'TODAY') {
    return colomboDayBounds(year, month, date);
  }

  if (preset === 'YESTERDAY') {
    const yesterday = new Date(Date.UTC(year, month, date - 1));
    return colomboDayBounds(
      yesterday.getUTCFullYear(),
      yesterday.getUTCMonth(),
      yesterday.getUTCDate(),
    );
  }

  if (preset === 'THIS_WEEK') {
    const dayOfWeek = cn.getUTCDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const mondayDate = date + diffToMonday;
    const startColombo = new Date(Date.UTC(year, month, mondayDate, 0, 0, 0, 0));
    const endColombo = new Date(Date.UTC(year, month, mondayDate + 6, 23, 59, 59, 999));
    return {
      start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
      end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
    };
  }

  const startColombo = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const endColombo = new Date(Date.UTC(year, month, lastDayOfMonth, 23, 59, 59, 999));
  return {
    start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
    end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
  };
}

export function businessDateRangeToIso(params: {
  preset: BusinessDatePreset;
  customStart?: string;
  customEnd?: string;
}): { startDate?: string; endDate?: string } {
  const { start, end } = resolveBusinessDateRange(params);
  return {
    startDate: start?.toISOString(),
    endDate: end?.toISOString(),
  };
}