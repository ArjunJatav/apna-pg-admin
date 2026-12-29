const TIME_ZONE = 'Asia/Kolkata';

const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const DATE_LABEL = new Intl.DateTimeFormat('en-IN', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const DATE_TIME_LABEL = new Intl.DateTimeFormat('en-IN', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** The calendar day in India, as YYYY-MM-DD, for any moment. */
export function indiaDay(value: string | Date = new Date()): string {
  return typeof value === 'string' && value.length === 10
    ? value
    : DAY_FORMAT.format(new Date(value));
}

export const today = (): string => indiaDay();
export const currentMonth = (): string => today().slice(0, 7);

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Moves a YYYY-MM month forward or back. */
export function shiftMonth(month: string, by: number): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 7);
}

export function formatDate(value: string | null): string {
  return value ? DATE_LABEL.format(new Date(value)) : '—';
}

export function formatDateTime(value: string): string {
  return DATE_TIME_LABEL.format(new Date(value));
}

// British English writes September as "Sept", which does not fit under the chart.
const MONTH_LABEL = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  year: 'numeric',
});

/** `2026-12` becomes `Dec 2026`. */
export function formatMonth(month: string): string {
  return MONTH_LABEL.format(new Date(`${month}-01T00:00:00Z`));
}

export function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit' }).format(new Date()),
  );
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}
