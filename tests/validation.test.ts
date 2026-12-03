import { validatePin, validateScheduled, validateThresholds, validateTransaction } from '@/validation/forms';

const valid = { type: 'expense' as const, amount: '150', categoryId: 'exp_food', transactionDate: '2026-11-09', description: ' Lunch ', paymentMethodId: 'pm_cash' };

describe('validateTransaction', () => {
  it('accepts a valid expense and trims description', () => {
    const r = validateTransaction(valid);
    expect(r).toEqual({ ok: true, value: { type: 'expense', amountMinor: 15000, categoryId: 'exp_food', transactionDate: '2026-11-09', description: 'Lunch', paymentMethodId: 'pm_cash' } });
  });
  it('requires amount > 0', () => {
    const r = validateTransaction({ ...valid, amount: '0' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.amount).toMatch(/greater than zero/);
  });
  it('highlights missing category and invalid date', () => {
    const r = validateTransaction({ ...valid, categoryId: null, transactionDate: '2026-02-30' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.categoryId).toBeDefined();
      expect(r.errors.transactionDate).toBeDefined();
    }
  });
  it('rejects invalid numeric input', () => {
    const r = validateTransaction({ ...valid, amount: '12.345' });
    expect(r.ok).toBe(false);
  });
});

describe('validateScheduled', () => {
  const base = { title: 'Internet', amount: '1500', categoryId: 'exp_bills', dueDate: '2026-12-01', description: '', recurrence: { frequency: 'monthly' as const, interval: 1, until: null } };
  it('accepts a monthly bill', () => {
    expect(validateScheduled(base).ok).toBe(true);
  });
  it('rejects an end date before the due date', () => {
    const r = validateScheduled({ ...base, recurrence: { ...base.recurrence, until: '2026-11-01' } });
    expect(r.ok).toBe(false);
  });
});

describe('misc validators', () => {
  it('thresholds', () => {
    expect(validateThresholds('90, 50,75, 50')).toEqual({ value: [50, 75, 90] });
    expect(validateThresholds('abc').error).toBeDefined();
  });
  it('pins', () => {
    expect(validatePin('1234')).not.toBeNull();
    expect(validatePin('1111')).not.toBeNull();
    expect(validatePin('12a4')).not.toBeNull();
    expect(validatePin('2580')).toBeNull();
  });
});
