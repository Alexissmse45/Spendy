/**
 * Date helpers. Calendar dates (transaction date, due date) are stored as
 * local "YYYY-MM-DD" strings, so a ₱150 lunch on Nov 9 stays on Nov 9 no matter
 * which timezone the record is later viewed in. Timestamps are epoch milliseconds.
 */

export type ISODate = string; // YYYY-MM-DD

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function isValidISODate(s: unknown): s is ISODate {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseISODate(s);
  return toISODate(d) === s;
}

export function today(now: Date = new Date()): ISODate {
  return toISODate(now);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = parseISODate(date);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Adds months, clamping to the last day of the target month (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: ISODate, months: number, anchorDay?: number): ISODate {
  const d = parseISODate(date);
  const day = anchorDay ?? d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return toISODate(target);
}

export function daysBetween(from: ISODate, to: ISODate): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export interface DateRange {
  start: ISODate; // inclusive
  end: ISODate; // inclusive
}

export function monthRange(ref: ISODate = today()): DateRange {
  const d = parseISODate(ref);
  return {
    start: toISODate(new Date(d.getFullYear(), d.getMonth(), 1)),
    end: toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  };
}

/** Week starting Monday (PH convention in most calendars used by banks). */
export function weekRange(ref: ISODate = today()): DateRange {
  const d = parseISODate(ref);
  const dow = (d.getDay() + 6) % 7; // 0 = Monday
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return { start: toISODate(start), end: toISODate(end) };
}

export function yearRange(ref: ISODate = today()): DateRange {
  const y = parseISODate(ref).getFullYear();
  return { start: `${y}-01-01`, end: `${y}-12-31` };
}

export function inRange(date: ISODate, range: DateRange): boolean {
  return date >= range.start && date <= range.end;
}

export function eachDay(range: DateRange): ISODate[] {
  const out: ISODate[] = [];
  let cur = range.start;
  let guard = 0;
  while (cur <= range.end && guard++ < 3700) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

export function monthKey(date: ISODate): string {
  return date.slice(0, 7);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${y}`;
}

export function shortMonth(key: string): string {
  return MONTHS[Number(key.slice(5, 7)) - 1] ?? key;
}

export function formatDate(date: ISODate, opts: { withYear?: boolean } = {}): string {
  const d = parseISODate(date);
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return opts.withYear === false ? base : `${base}, ${d.getFullYear()}`;
}

export function relativeDayLabel(date: ISODate, ref: ISODate = today()): string {
  const diff = daysBetween(ref, date);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  return formatDate(date, { withYear: parseISODate(date).getFullYear() !== parseISODate(ref).getFullYear() });
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
