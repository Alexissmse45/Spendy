import { displayStatus, nextDueDate, occurrenceId, paymentTransactionId, reminderPlan } from '@/features/scheduled-expenses/scheduling';
import { addMonths, weekRange } from '@/utils/dates';

describe('payment status', () => {
  const ref = '2026-11-10';
  it.each([
    ['2026-11-20', 'upcoming'],
    ['2026-11-13', 'due_soon'],
    ['2026-11-10', 'due_soon'],
    ['2026-11-09', 'overdue'],
  ])('due %s → %s', (dueDate, status) => {
    expect(displayStatus({ dueDate, paymentStatus: 'upcoming' }, ref)).toBe(status);
  });
  it('keeps paid/cancelled', () => {
    expect(displayStatus({ dueDate: '2026-01-01', paymentStatus: 'paid' }, ref)).toBe('paid');
    expect(displayStatus({ dueDate: '2026-01-01', paymentStatus: 'cancelled' }, ref)).toBe('cancelled');
  });
});

describe('recurrence', () => {
  it('computes next dates', () => {
    expect(nextDueDate('2026-11-10', { frequency: 'daily', interval: 1, until: null })).toBe('2026-11-11');
    expect(nextDueDate('2026-11-10', { frequency: 'weekly', interval: 2, until: null })).toBe('2026-11-24');
    expect(nextDueDate('2026-11-10', { frequency: 'monthly', interval: 1, until: null })).toBe('2026-12-10');
    expect(nextDueDate('2026-11-10', { frequency: 'yearly', interval: 1, until: null })).toBe('2027-11-10');
    expect(nextDueDate('2026-11-10', { frequency: 'none', interval: 1, until: null })).toBeNull();
  });
  it('clamps month ends and keeps the anchor day', () => {
    expect(nextDueDate('2026-01-31', { frequency: 'monthly', interval: 1, until: null }, 31)).toBe('2026-02-28');
    expect(nextDueDate('2026-02-28', { frequency: 'monthly', interval: 1, until: null }, 31)).toBe('2026-03-31');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
  });
  it('stops after the until date', () => {
    expect(nextDueDate('2026-11-10', { frequency: 'monthly', interval: 1, until: '2026-12-01' })).toBeNull();
  });
  it('produces deterministic ids for idempotent payments', () => {
    expect(paymentTransactionId('abc')).toBe(paymentTransactionId('abc'));
    expect(occurrenceId('s1', '2026-12-10')).toBe('s1__2026-12-10');
  });
});

describe('reminders', () => {
  const base = { dueDate: '2026-11-20', paymentStatus: 'upcoming' as const, deletedAt: null };
  it('plans future reminders only', () => {
    const plan = reminderPlan({ ...base, reminderSettings: { enabled: true, daysBefore: [7, 3, 1, 0] } }, '2026-11-15');
    expect(plan.map((p) => p.date)).toEqual(['2026-11-17', '2026-11-19', '2026-11-20']);
  });
  it('respects disabled reminders and paid items', () => {
    expect(reminderPlan({ ...base, reminderSettings: { enabled: false, daysBefore: [1] } }, '2026-11-01')).toEqual([]);
    expect(reminderPlan({ ...base, paymentStatus: 'paid', reminderSettings: { enabled: true, daysBefore: [1] } }, '2026-11-01')).toEqual([]);
  });
});

describe('week range', () => {
  it('starts on Monday', () => {
    expect(weekRange('2026-11-12')).toEqual({ start: '2026-11-09', end: '2026-11-15' });
  });
});
