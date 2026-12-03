import type { Budget, ScheduledExpense, Transaction, TransactionType } from '@/types/models';
import { addMonths, eachDay, inRange, monthKey, monthRange, today, type DateRange, type ISODate } from '@/utils/dates';

/**
 * Pure financial calculations. All inputs/outputs are integer minor units.
 * Soft-deleted records are always excluded.
 */

type TxLike = Pick<Transaction, 'type' | 'amountMinor' | 'transactionDate' | 'categoryId' | 'deletedAt'>;
type SchedLike = Pick<ScheduledExpense, 'amountMinor' | 'dueDate' | 'paymentStatus' | 'deletedAt'>;

const live = <T extends { deletedAt: number | null }>(rows: T[]) => rows.filter((r) => r.deletedAt == null);

export function sumByType(txs: TxLike[], type: TransactionType, range?: DateRange): number {
  let total = 0;
  for (const t of live(txs)) {
    if (t.type !== type) continue;
    if (range && !inRange(t.transactionDate, range)) continue;
    total += t.amountMinor;
  }
  return total;
}

export interface Totals {
  income: number;
  expenses: number;
  net: number;
}

export function totals(txs: TxLike[], range?: DateRange): Totals {
  const income = sumByType(txs, 'income', range);
  const expenses = sumByType(txs, 'expense', range);
  return { income, expenses, net: income - expenses };
}

export interface AvailableBalance {
  amount: number;
  /** false when the user never configured a starting balance — UI must say so. */
  hasStartingBalance: boolean;
}

/** Actual available balance = starting balance + recorded income − recorded expenses. */
export function availableBalance(startingBalanceMinor: number | null, txs: TxLike[]): AvailableBalance {
  const { net } = totals(txs);
  return { amount: (startingBalanceMinor ?? 0) + net, hasStartingBalance: startingBalanceMinor != null };
}

/** Unpaid (upcoming/overdue) scheduled expenses due on or before `horizon`. */
export function unpaidScheduledTotal(items: SchedLike[], horizon: ISODate): number {
  let total = 0;
  for (const s of live(items)) {
    if (s.paymentStatus !== 'upcoming') continue;
    if (s.dueDate > horizon) continue;
    total += s.amountMinor;
  }
  return total;
}

/** Projected balance = available balance − unpaid scheduled expenses within the projection period. */
export function projectedBalance(available: number, items: SchedLike[], horizon: ISODate): number {
  return available - unpaidScheduledTotal(items, horizon);
}

/** Budget utilisation in percent (null when no budget is set). */
export function budgetUtilization(spentMinor: number, budgetMinor: number | null | undefined): number | null {
  if (!budgetMinor || budgetMinor <= 0) return null;
  return (spentMinor / budgetMinor) * 100;
}

export function remainingBudget(budgetMinor: number, spentMinor: number): number {
  return budgetMinor - spentMinor;
}

export interface CategoryTotal {
  categoryId: string;
  amount: number;
  /** 0..1 share of the total */
  share: number;
}

export function categoryTotals(txs: TxLike[], type: TransactionType, range?: DateRange): CategoryTotal[] {
  const map = new Map<string, number>();
  let all = 0;
  for (const t of live(txs)) {
    if (t.type !== type) continue;
    if (range && !inRange(t.transactionDate, range)) continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amountMinor);
    all += t.amountMinor;
  }
  return [...map.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount, share: all > 0 ? amount / all : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export function dailyTotals(txs: TxLike[], range: DateRange, type: TransactionType = 'expense'): { date: ISODate; amount: number }[] {
  const map = new Map<string, number>();
  for (const t of live(txs)) {
    if (t.type !== type || !inRange(t.transactionDate, range)) continue;
    map.set(t.transactionDate, (map.get(t.transactionDate) ?? 0) + t.amountMinor);
  }
  return eachDay(range).map((date) => ({ date, amount: map.get(date) ?? 0 }));
}

export interface MonthTotals {
  month: string; // YYYY-MM
  income: number;
  expenses: number;
}

/** Income/expense totals for the `count` months ending with the month of `ref`. */
export function monthlyTotals(txs: TxLike[], count: number, ref: ISODate = today()): MonthTotals[] {
  const months: string[] = [];
  const firstOfRef = `${monthKey(ref)}-01`;
  for (let i = count - 1; i >= 0; i--) months.push(monthKey(addMonths(firstOfRef, -i)));
  const map = new Map(months.map((m) => [m, { month: m, income: 0, expenses: 0 }]));
  for (const t of live(txs)) {
    const row = map.get(monthKey(t.transactionDate));
    if (!row) continue;
    if (t.type === 'income') row.income += t.amountMinor;
    else row.expenses += t.amountMinor;
  }
  return months.map((m) => map.get(m)!);
}

export interface BudgetProgress {
  budget: Pick<Budget, 'id' | 'categoryId' | 'amountMinor' | 'alertThresholds'>;
  spent: number;
  remaining: number;
  percent: number;
  exceeded: boolean;
  /** Highest configured threshold reached, or null */
  reachedThreshold: number | null;
}

export function budgetProgress(
  budgets: Pick<Budget, 'id' | 'categoryId' | 'amountMinor' | 'alertThresholds' | 'deletedAt'>[],
  txs: TxLike[],
  month: ISODate = today(),
): BudgetProgress[] {
  const range = monthRange(month);
  return live(budgets).map((b) => {
    const spent = b.categoryId == null ? sumByType(txs, 'expense', range) : categorySpent(txs, b.categoryId, range);
    const percent = b.amountMinor > 0 ? (spent / b.amountMinor) * 100 : 0;
    const reached = [...b.alertThresholds].sort((x, y) => y - x).find((th) => percent >= th) ?? null;
    return { budget: b, spent, remaining: b.amountMinor - spent, percent, exceeded: spent > b.amountMinor, reachedThreshold: reached };
  });
}

function categorySpent(txs: TxLike[], categoryId: string, range: DateRange): number {
  let total = 0;
  for (const t of live(txs)) {
    if (t.type === 'expense' && t.categoryId === categoryId && inRange(t.transactionDate, range)) total += t.amountMinor;
  }
  return total;
}

/** Thresholds crossed when spending moves from `before` to `after`. */
export function newlyCrossedThresholds(beforeMinor: number, afterMinor: number, budgetMinor: number, thresholds: number[]): number[] {
  if (budgetMinor <= 0 || afterMinor <= beforeMinor) return [];
  const pb = (beforeMinor / budgetMinor) * 100;
  const pa = (afterMinor / budgetMinor) * 100;
  return thresholds.filter((t) => pb < t && pa >= t).sort((a, b) => a - b);
}

/**
 * Savings progress toward the monthly savings target: positive net cash flow
 * this month divided by the target (0..1+). null when no target is set.
 */
export function savingsProgress(monthlyNetMinor: number, savingsGoalMinor: number | null): { saved: number; ratio: number } | null {
  if (!savingsGoalMinor || savingsGoalMinor <= 0) return null;
  const saved = Math.max(0, monthlyNetMinor);
  return { saved, ratio: saved / savingsGoalMinor };
}

/** Back-solve a starting balance from a "current balance" the user typed in. */
export function startingBalanceFromCurrent(currentBalanceMinor: number, txs: TxLike[]): number {
  return currentBalanceMinor - totals(txs).net;
}

export function comparePeriods(current: number, previous: number): { diff: number; percent: number | null } {
  return { diff: current - previous, percent: previous > 0 ? ((current - previous) / previous) * 100 : null };
}
