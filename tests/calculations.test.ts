import {
  availableBalance,
  budgetProgress,
  budgetUtilization,
  categoryTotals,
  dailyTotals,
  monthlyTotals,
  newlyCrossedThresholds,
  projectedBalance,
  remainingBudget,
  savingsProgress,
  startingBalanceFromCurrent,
  totals,
} from '@/features/finance/calculations';
import { monthRange } from '@/utils/dates';

const tx = (type: 'income' | 'expense', amountMinor: number, transactionDate: string, categoryId = 'exp_food', deletedAt: number | null = null) => ({
  type,
  amountMinor,
  transactionDate,
  categoryId,
  deletedAt,
});

const data = [
  tx('income', 2_500_000, '2026-11-01', 'inc_salary'),
  tx('expense', 15_000, '2026-11-09', 'exp_food'),
  tx('expense', 200_000, '2026-11-10', 'exp_transport'),
  tx('expense', 50_000, '2026-11-15', 'exp_food'),
  tx('expense', 99_999, '2026-11-16', 'exp_food', 123), // deleted — must be ignored
  tx('expense', 30_000, '2026-10-20', 'exp_shopping'),
  tx('income', 100_000, '2026-10-05', 'inc_bonus'),
];

describe('totals and balances', () => {
  it('computes monthly income, expenses and net cash flow', () => {
    expect(totals(data, monthRange('2026-11-20'))).toEqual({ income: 2_500_000, expenses: 265_000, net: 2_235_000 });
  });

  it('available balance = starting + income − expenses (excluding deleted)', () => {
    expect(availableBalance(1_000_000, data)).toEqual({ amount: 1_000_000 + 2_600_000 - 295_000, hasStartingBalance: true });
  });

  it('does not invent a starting balance', () => {
    expect(availableBalance(null, data)).toEqual({ amount: 2_305_000, hasStartingBalance: false });
  });

  it('projected balance subtracts only unpaid scheduled items inside the horizon', () => {
    const sched = [
      { amountMinor: 150_000, dueDate: '2026-11-25', paymentStatus: 'upcoming' as const, deletedAt: null },
      { amountMinor: 500_000, dueDate: '2026-12-15', paymentStatus: 'upcoming' as const, deletedAt: null }, // after horizon
      { amountMinor: 70_000, dueDate: '2026-11-20', paymentStatus: 'paid' as const, deletedAt: null }, // already paid
      { amountMinor: 10_000, dueDate: '2026-11-21', paymentStatus: 'cancelled' as const, deletedAt: null },
      { amountMinor: 10_000, dueDate: '2026-11-01', paymentStatus: 'upcoming' as const, deletedAt: null }, // overdue counts
    ];
    expect(projectedBalance(1_000_000, sched, '2026-11-30')).toBe(1_000_000 - 160_000);
  });

  it('back-solves the starting balance from a current balance', () => {
    expect(startingBalanceFromCurrent(500_000, data)).toBe(500_000 - 2_305_000);
  });
});

describe('budgets', () => {
  it('utilization and remaining', () => {
    expect(budgetUtilization(375_000, 500_000)).toBe(75);
    expect(budgetUtilization(100, 0)).toBeNull();
    expect(remainingBudget(500_000, 600_000)).toBe(-100_000);
  });

  it('budget progress for overall and category budgets', () => {
    const budgets = [
      { id: 'b1', categoryId: 'exp_food', amountMinor: 100_000, alertThresholds: [50, 75, 90, 100], deletedAt: null },
      { id: 'b2', categoryId: null, amountMinor: 1_000_000, alertThresholds: [50, 75], deletedAt: null },
    ];
    const [food, overall] = budgetProgress(budgets, data, '2026-11-30');
    expect(food.spent).toBe(65_000);
    expect(food.percent).toBeCloseTo(65);
    expect(food.reachedThreshold).toBe(50);
    expect(food.exceeded).toBe(false);
    expect(overall.spent).toBe(265_000);
    expect(overall.remaining).toBe(735_000);
  });

  it('detects newly crossed thresholds only once', () => {
    expect(newlyCrossedThresholds(40_000, 80_000, 100_000, [50, 75, 90, 100])).toEqual([50, 75]);
    expect(newlyCrossedThresholds(80_000, 85_000, 100_000, [50, 75, 90, 100])).toEqual([]);
    expect(newlyCrossedThresholds(80_000, 120_000, 100_000, [50, 75, 90, 100])).toEqual([90, 100]);
    expect(newlyCrossedThresholds(80_000, 70_000, 100_000, [50])).toEqual([]);
  });
});

describe('analytics', () => {
  it('category totals are sorted with shares', () => {
    const res = categoryTotals(data, 'expense', monthRange('2026-11-01'));
    expect(res.map((r) => r.categoryId)).toEqual(['exp_transport', 'exp_food']);
    expect(res[0].amount).toBe(200_000);
    expect(res[0].share + res[1].share).toBeCloseTo(1);
  });

  it('daily totals cover every day in range', () => {
    const days = dailyTotals(data, { start: '2026-11-08', end: '2026-11-11' });
    expect(days).toEqual([
      { date: '2026-11-08', amount: 0 },
      { date: '2026-11-09', amount: 15_000 },
      { date: '2026-11-10', amount: 200_000 },
      { date: '2026-11-11', amount: 0 },
    ]);
  });

  it('monthly totals for comparison', () => {
    const res = monthlyTotals(data, 3, '2026-11-15');
    expect(res).toEqual([
      { month: '2026-09', income: 0, expenses: 0 },
      { month: '2026-10', income: 100_000, expenses: 30_000 },
      { month: '2026-11', income: 2_500_000, expenses: 265_000 },
    ]);
  });

  it('savings progress', () => {
    expect(savingsProgress(500_000, 1_000_000)).toEqual({ saved: 500_000, ratio: 0.5 });
    expect(savingsProgress(-5, 1_000_000)).toEqual({ saved: 0, ratio: 0 });
    expect(savingsProgress(5, null)).toBeNull();
  });
});
