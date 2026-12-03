import { BudgetsDef, FinancialSettingsDef } from '@/database/entities';
import type { LocalDatabase } from '@/database/repositories/localDatabase';
import type { Budget } from '@/types/models';
import { FINANCIAL_SETTINGS_ID } from '@/types/models';
import { addDays, addMonths, today } from '@/utils/dates';
import { newId } from '@/utils/id';
import { createScheduled, createTransaction } from './actions';

/**
 * Sample data for GUEST MODE ONLY. It lives in the temporary guest database,
 * is never synced, and is deleted when the guest session ends.
 */
export async function seedGuestDemo(db: LocalDatabase): Promise<void> {
  if (db.syncEnabled) throw new Error('Demo data is only allowed in guest mode');
  if (await db.getSetting('demoSeeded', false)) return;
  const t = today();
  const lastMonth = addMonths(t, -1);
  const tx = (type: 'income' | 'expense', amount: number, categoryId: string, daysAgo: number, description: string, paymentMethodId = 'pm_cash', base = t) =>
    createTransaction(db, newId(), {
      type,
      amountMinor: amount * 100,
      categoryId,
      transactionDate: addDays(base, -daysAgo),
      description,
      paymentMethodId,
      currency: 'PHP',
    });

  await tx('income', 25000, 'inc_salary', 0, 'Monthly salary (demo)', 'pm_bank');
  await tx('expense', 150, 'exp_food', 0, 'Lunch with friends');
  await tx('expense', 85, 'exp_transport', 1, 'Jeepney & MRT', 'pm_cash');
  await tx('expense', 1299, 'exp_shopping', 2, 'Running shoes', 'pm_gcash');
  await tx('expense', 2450, 'exp_groceries', 3, 'Weekly groceries', 'pm_debit');
  await tx('expense', 1500, 'exp_bills', 4, 'Internet bill', 'pm_maya');
  await tx('expense', 549, 'exp_subscriptions', 5, 'Streaming subscription', 'pm_credit');
  await tx('expense', 380, 'exp_food', 6, 'Coffee and pastries', 'pm_gcash');
  await tx('income', 22000, 'inc_salary', 2, 'Salary (demo)', 'pm_bank', lastMonth);
  await tx('expense', 3200, 'exp_groceries', 5, 'Groceries', 'pm_debit', lastMonth);
  await tx('expense', 2100, 'exp_food', 8, 'Family dinner', 'pm_cash', lastMonth);
  await tx('expense', 900, 'exp_transport', 10, 'Grab rides', 'pm_gcash', lastMonth);

  await db.save(FinancialSettingsDef, FINANCIAL_SETTINGS_ID, { startingBalanceMinor: 500000, savingsGoalMinor: 500000 });
  await db.insertIfAbsent<Budget>(BudgetsDef, newId(), {
    categoryId: 'exp_food',
    amountMinor: 500000,
    currency: 'PHP',
    period: 'monthly',
    startDate: t,
    endDate: null,
    alertThresholds: [50, 75, 90, 100],
  });
  await db.insertIfAbsent<Budget>(BudgetsDef, newId(), {
    categoryId: null,
    amountMinor: 1800000,
    currency: 'PHP',
    period: 'monthly',
    startDate: t,
    endDate: null,
    alertThresholds: [50, 75, 90, 100],
  });
  await createScheduled(db, newId(), {
    title: 'Electricity bill',
    amountMinor: 280000,
    categoryId: 'exp_bills',
    dueDate: addDays(t, 2),
    description: 'Demo scheduled payment',
    recurrence: { frequency: 'monthly', interval: 1, until: null },
    reminderSettings: { enabled: false, daysBefore: [1] },
    currency: 'PHP',
  });
  await createScheduled(db, newId(), {
    title: 'Rent',
    amountMinor: 800000,
    categoryId: 'exp_housing',
    dueDate: addDays(t, 9),
    description: '',
    recurrence: { frequency: 'monthly', interval: 1, until: null },
    reminderSettings: { enabled: false, daysBefore: [3] },
    currency: 'PHP',
  });
  await db.setSetting('demoSeeded', true);
}
