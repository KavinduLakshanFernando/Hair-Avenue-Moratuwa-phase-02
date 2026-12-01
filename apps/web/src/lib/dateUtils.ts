/**
 * Timezone and Date utilities for Hair Avenue Salon Management System.
 * Salon operational timezone: Asia/Colombo (UTC+05:30).
 */

export const SALON_TIMEZONE = 'Asia/Colombo';

/**
 * Returns a YYYY-MM-DD string representation of a given date in the salon's timezone (Asia/Colombo).
 */
export function formatInSalonDateKey(dateInput: Date | string | number): string {
  const date = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SALON_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Returns formatted time (e.g. "10:30 AM") in the salon's timezone.
 */
export function formatInSalonTime(
  dateInput: Date | string | number,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-US', {
    timeZone: SALON_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  }).format(date);
}

/**
 * Returns formatted localized date string in the salon's timezone.
 */
export function formatInSalonDate(
  dateInput: Date | string | number,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-US', {
    timeZone: SALON_TIMEZONE,
    ...options,
  }).format(date);
}

/**
 * Given a Date (or Date representation in Colombo), returns ISO start and end strings
 * covering the full calendar day (00:00:00.000 to 23:59:59.999) in Asia/Colombo (+05:30).
 */
export function getSalonDayBounds(dateInput: Date | string | number): {
  startDateStr: string;
  endDateStr: string;
} {
  const dateKey = formatInSalonDateKey(dateInput);
  const start = new Date(`${dateKey}T00:00:00.000+05:30`);
  const end = new Date(`${dateKey}T23:59:59.999+05:30`);
  return {
    startDateStr: start.toISOString(),
    endDateStr: end.toISOString(),
  };
}

/**
 * Given a base date, returns an array of 7 Dates representing the week (Monday through Sunday)
 * anchored to the salon's timezone (Asia/Colombo).
 */
export function getSalonWeekDays(currentDate: Date): Date[] {
  // Determine year, month, day in Asia/Colombo
  const colomboParts = new Intl.DateTimeFormat('en-US', {
    timeZone: SALON_TIMEZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  }).formatToParts(currentDate);

  const partMap: Record<string, string> = {};
  for (const p of colomboParts) {
    partMap[p.type] = p.value;
  }

  // Create a Date at Colombo local noon to prevent daylight / boundary rollover issues
  const currNoon = new Date(Date.UTC(
    parseInt(partMap.year, 10),
    parseInt(partMap.month, 10) - 1,
    parseInt(partMap.day, 10),
    12, 0, 0, 0
  ));

  // Weekday in Colombo: Mon = 1, ..., Sun = 0
  const weekdayStr = partMap.weekday; // Mon, Tue, Wed, Thu, Fri, Sat, Sun
  const weekdayIndexMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const day = weekdayIndexMap[weekdayStr] ?? 0;
  const diffToMonday = (day === 0 ? -6 : 1) - day;

  const monday = new Date(currNoon.getTime() + diffToMonday * 86400000);

  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    days.push(new Date(monday.getTime() + i * 86400000));
  }
  return days;
}

/**
 * Given a base date, returns ISO start (Monday 00:00:00.000+05:30) and end (Sunday 23:59:59.999+05:30)
 * strings covering the full week in Asia/Colombo.
 */
/**
 * Build an ISO instant from a salon calendar date (YYYY-MM-DD) and local wall time (HH:mm).
 */
/** True when the instant is before now (optional grace for clock skew). */
export function isAppointmentStartInPast(startIso: string, graceMs = 0): boolean {
  const t = new Date(startIso).getTime();
  return Number.isFinite(t) && t < Date.now() - graceMs;
}

export function salonLocalDateTimeToIso(dateKey: string, timeHHmm: string): string {
  const [rawH = '10', rawM = '00'] = timeHHmm.split(':');
  const hour = rawH.padStart(2, '0');
  const minute = rawM.padStart(2, '0');
  const dt = new Date(`${dateKey}T${hour}:${minute}:00.000+05:30`);
  return dt.toISOString();
}

/** HH:mm (24h) for date/time inputs, in Asia/Colombo. */
export function formatSalonTimeInputValue(dateInput: Date | string | number): string {
  const date =
    typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '10:00';

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SALON_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '10';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
}

export function getSalonWeekBounds(currentDate: Date): {
  startDateStr: string;
  endDateStr: string;
  weekDays: Date[];
} {
  const weekDays = getSalonWeekDays(currentDate);
  const firstDayKey = formatInSalonDateKey(weekDays[0]);
  const lastDayKey = formatInSalonDateKey(weekDays[6]);

  const start = new Date(`${firstDayKey}T00:00:00.000+05:30`);
  const end = new Date(`${lastDayKey}T23:59:59.999+05:30`);

  return {
    startDateStr: start.toISOString(),
    endDateStr: end.toISOString(),
    weekDays,
  };
}
