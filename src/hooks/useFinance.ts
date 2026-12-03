import { useMemo } from 'react';
import { useData } from '@/contexts/DataContext';
import { availableBalance, budgetProgress, projectedBalance, savingsProgress, totals, unpaidScheduledTotal } from '@/features/finance/calculations';
import { displayStatus } from '@/features/scheduled-expenses/scheduling';
import { addDays, monthRange, today } from '@/utils/dates';

/** Dashboard figures derived from local data (works offline). */
export function useFinanceSummary(projectionDays = 30) {
  const { transactions, scheduled, budgets, settings } = useData();
  return useMemo(() => {
    const t = today();
    const month = monthRange(t);
    const monthTotals = totals(transactions, month);
    const available = availableBalance(settings?.startingBalanceMinor ?? null, transactions);
    const horizon = addDays(t, projectionDays);
    const overall = budgetProgress(budgets, transactions, t).find((b) => b.budget.categoryId == null);
    const monthlyBudget = overall?.budget.amountMinor ?? settings?.monthlyBudgetMinor ?? null;
    const upcoming = scheduled
      .filter((s) => s.deletedAt == null && s.paymentStatus === 'upcoming')
      .map((s) => ({ ...s, status: displayStatus(s, t) }))
      .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
    return {
      month,
      monthTotals,
      available,
      projected: projectedBalance(available.amount, scheduled, horizon),
      upcomingTotal: unpaidScheduledTotal(scheduled, horizon),
      projectionDays,
      monthlyBudget,
      remainingBudget: monthlyBudget != null ? monthlyBudget - monthTotals.expenses : null,
      budgetUsedPct: monthlyBudget ? (monthTotals.expenses / monthlyBudget) * 100 : null,
      savings: savingsProgress(monthTotals.net, settings?.savingsGoalMinor ?? null),
      upcoming,
    };
  }, [transactions, scheduled, budgets, settings, projectionDays]);
}

export function useHideBalances(): boolean {
  const { settings } = useData();
  return !!settings?.privacySettings?.hideBalances;
}
