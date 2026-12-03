import { DUE_SOON_DAYS } from '@/constants/defaults';
import type { PaymentStatus, Recurrence, ScheduledExpense } from '@/types/models';
import { addDays, addMonths, daysBetween, parseISODate, today, type ISODate } from '@/utils/dates';

type StatusInput = Pick<ScheduledExpense, 'paymentStatus' | 'dueDate'>;

/** Upcoming → Due soon (≤ 3 days) → Overdue (past due), derived from the stored status. */
export function displayStatus(item: StatusInput, ref: ISODate = today()): PaymentStatus {
  if (item.paymentStatus !== 'upcoming') return item.paymentStatus;
  const diff = daysBetween(ref, item.dueDate);
  if (diff < 0) return 'overdue';
  if (diff <= DUE_SOON_DAYS) return 'due_soon';
  return 'upcoming';
}

export const STATUS_LABEL: Record<PaymentStatus, string> = {
  upcoming: 'Upcoming',
  due_soon: 'Due soon',
  overdue: 'Overdue',
  paid: 'Paid',
  cancelled: 'Cancelled',
};

/** Next due date for a recurring item, or null when the series has ended / is one-off. */
export function nextDueDate(dueDate: ISODate, recurrence: Recurrence, anchorDay?: number): ISODate | null {
  const n = Math.max(1, Math.floor(recurrence.interval || 1));
  let next: ISODate;
  switch (recurrence.frequency) {
    case 'daily':
      next = addDays(dueDate, n);
      break;
    case 'weekly':
      next = addDays(dueDate, 7 * n);
      break;
    case 'monthly':
      next = addMonths(dueDate, n, anchorDay);
      break;
    case 'yearly':
      next = addMonths(dueDate, 12 * n, anchorDay);
      break;
    default:
      return null;
  }
  if (recurrence.until && next > recurrence.until) return null;
  return next;
}

/** Deterministic IDs make "Mark as paid" idempotent across retries and devices. */
export function paymentTransactionId(expenseId: string): string {
  return `pay_${expenseId}`;
}

export function occurrenceId(seriesId: string, dueDate: ISODate): string {
  return `${seriesId}__${dueDate}`;
}

export function recurrenceLabel(r: Recurrence): string {
  if (r.frequency === 'none') return 'One-time';
  const unit = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' }[r.frequency];
  const base = r.interval <= 1 ? `Every ${unit}` : `Every ${r.interval} ${unit}s`;
  return r.until ? `${base} until ${r.until}` : base;
}

/** The day of month the series was anchored to (keeps "31st" stable across short months). */
export function anchorDayFor(seriesFirstDueDate: ISODate): number {
  return parseISODate(seriesFirstDueDate).getDate();
}

export interface ReminderPlan {
  daysBefore: number;
  date: ISODate;
}

/** Reminder dates still in the future (or today) for an unpaid item. */
export function reminderPlan(item: Pick<ScheduledExpense, 'dueDate' | 'paymentStatus' | 'reminderSettings' | 'deletedAt'>, ref: ISODate = today()): ReminderPlan[] {
  if (item.deletedAt != null || item.paymentStatus !== 'upcoming' || !item.reminderSettings.enabled) return [];
  return [...new Set(item.reminderSettings.daysBefore)]
    .map((d) => ({ daysBefore: d, date: addDays(item.dueDate, -d) }))
    .filter((p) => p.date >= ref)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}
