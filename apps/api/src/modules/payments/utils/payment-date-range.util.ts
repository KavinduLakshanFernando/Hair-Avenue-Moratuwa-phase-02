export type PaymentDatePreset =
  | 'TODAY'
  | 'YESTERDAY'
  | 'THIS_WEEK'
  | 'THIS_MONTH'
  | 'CUSTOM';

const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function colomboNow(): Date {
  const now = new Date();
  return new Date(now.getTime() + COLOMBO_OFFSET_MS);
}

function colomboDayBounds(year: number, month: number, date: number): { start: Date; end: Date } {
  const startColombo = new Date(Date.UTC(year, month, date, 0, 0, 0, 0));
  const endColombo = new Date(Date.UTC(year, month, date, 23, 59, 59, 999));
  return {
    start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
    end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
  };
}

/**
 * Authoritative Asia/Colombo business-day boundaries for payment reporting.
 */
export function resolvePaymentDateRange(params: {
  preset?: PaymentDatePreset;
  startDate?: string;
  endDate?: string;
}): { start?: Date; end?: Date; preset: PaymentDatePreset } {
  const preset = params.preset ?? (params.startDate || params.endDate ? 'CUSTOM' : 'THIS_MONTH');

  if (preset === 'CUSTOM') {
    return {
      preset,
      start: params.startDate ? new Date(params.startDate) : undefined,
      end: params.endDate ? new Date(params.endDate) : undefined,
    };
  }

  const cn = colomboNow();
  const year = cn.getUTCFullYear();
  const month = cn.getUTCMonth();
  const date = cn.getUTCDate();

  if (preset === 'TODAY') {
    const { start, end } = colomboDayBounds(year, month, date);
    return { preset, start, end };
  }

  if (preset === 'YESTERDAY') {
    const yesterday = new Date(Date.UTC(year, month, date - 1));
    const { start, end } = colomboDayBounds(
      yesterday.getUTCFullYear(),
      yesterday.getUTCMonth(),
      yesterday.getUTCDate(),
    );
    return { preset, start, end };
  }

  if (preset === 'THIS_WEEK') {
    const dayOfWeek = cn.getUTCDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const mondayDate = date + diffToMonday;
    const startColombo = new Date(Date.UTC(year, month, mondayDate, 0, 0, 0, 0));
    const endColombo = new Date(Date.UTC(year, month, mondayDate + 6, 23, 59, 59, 999));
    return {
      preset,
      start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
      end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
    };
  }

  // THIS_MONTH
  const startColombo = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const endColombo = new Date(Date.UTC(year, month, lastDayOfMonth, 23, 59, 59, 999));
  return {
    preset,
    start: new Date(startColombo.getTime() - COLOMBO_OFFSET_MS),
    end: new Date(endColombo.getTime() - COLOMBO_OFFSET_MS),
  };
}