import type { EntityName } from '@/services/synchronization/types';
import type { Budget, Category, FinancialSettings, PaymentMethod, ScheduledExpense, SyncedRecord, Transaction } from '@/types/models';

/**
 * Declarative mapping between domain objects (camelCase), SQLite columns
 * (snake_case) and Firestore documents. `local: true` columns never leave the device.
 */
export type ColumnKind = 'text' | 'int' | 'bool' | 'json';
export interface ColumnDef {
  col: string;
  kind: ColumnKind;
  local?: boolean;
}

export interface EntityDef<T extends SyncedRecord> {
  name: EntityName;
  table: string;
  /** Firestore field that repeats the document id (e.g. transactionId). */
  idField: string;
  columns: { [K in Exclude<keyof T, keyof SyncedRecord>]: ColumnDef };
}

const c = (col: string, kind: ColumnKind, local = false): ColumnDef => ({ col, kind, local });

export const TransactionsDef: EntityDef<Transaction> = {
  name: 'transactions',
  table: 'transactions',
  idField: 'transactionId',
  columns: {
    type: c('type', 'text'),
    amountMinor: c('amount_minor', 'int'),
    currency: c('currency', 'text'),
    categoryId: c('category_id', 'text'),
    description: c('description', 'text'),
    paymentMethodId: c('payment_method_id', 'text'),
    transactionDate: c('transaction_date', 'text'),
    receiptURL: c('receipt_url', 'text'),
    receiptPublicId: c('receipt_public_id', 'text'),
    receiptLocalUri: c('receipt_local_uri', 'text', true),
    receiptStatus: c('receipt_status', 'text', true),
    scheduledExpenseId: c('scheduled_expense_id', 'text'),
  },
};

export const CategoriesDef: EntityDef<Category> = {
  name: 'categories',
  table: 'categories',
  idField: 'categoryId',
  columns: {
    name: c('name', 'text'),
    type: c('type', 'text'),
    icon: c('icon', 'text'),
    color: c('color', 'text'),
    isDefault: c('is_default', 'bool'),
  },
};

export const PaymentMethodsDef: EntityDef<PaymentMethod> = {
  name: 'paymentMethods',
  table: 'payment_methods',
  idField: 'paymentMethodId',
  columns: {
    name: c('name', 'text'),
    icon: c('icon', 'text'),
    isDefault: c('is_default', 'bool'),
  },
};

export const BudgetsDef: EntityDef<Budget> = {
  name: 'budgets',
  table: 'budgets',
  idField: 'budgetId',
  columns: {
    categoryId: c('category_id', 'text'),
    amountMinor: c('amount_minor', 'int'),
    currency: c('currency', 'text'),
    period: c('period', 'text'),
    startDate: c('start_date', 'text'),
    endDate: c('end_date', 'text'),
    alertThresholds: c('alert_thresholds', 'json'),
  },
};

export const ScheduledExpensesDef: EntityDef<ScheduledExpense> = {
  name: 'scheduledExpenses',
  table: 'scheduled_expenses',
  idField: 'expenseId',
  columns: {
    title: c('title', 'text'),
    amountMinor: c('amount_minor', 'int'),
    currency: c('currency', 'text'),
    categoryId: c('category_id', 'text'),
    dueDate: c('due_date', 'text'),
    description: c('description', 'text'),
    recurrence: c('recurrence', 'json'),
    paymentStatus: c('payment_status', 'text'),
    reminderSettings: c('reminder_settings', 'json'),
    attachmentURL: c('attachment_url', 'text'),
    attachmentPublicId: c('attachment_public_id', 'text'),
    attachmentLocalUri: c('attachment_local_uri', 'text', true),
    attachmentStatus: c('attachment_status', 'text', true),
    paidTransactionId: c('paid_transaction_id', 'text'),
    seriesId: c('series_id', 'text'),
  },
};

export const FinancialSettingsDef: EntityDef<FinancialSettings> = {
  name: 'financialSettings',
  table: 'financial_settings',
  idField: 'settingsId',
  columns: {
    monthlySalaryMinor: c('monthly_salary_minor', 'int'),
    additionalIncomeMinor: c('additional_income_minor', 'int'),
    startingBalanceMinor: c('starting_balance_minor', 'int'),
    savingsGoalMinor: c('savings_goal_minor', 'int'),
    monthlyBudgetMinor: c('monthly_budget_minor', 'int'),
    currency: c('currency', 'text'),
    privacySettings: c('privacy_settings', 'json'),
  },
};

export const ENTITY_DEFS: Record<EntityName, EntityDef<any>> = {
  transactions: TransactionsDef,
  categories: CategoriesDef,
  paymentMethods: PaymentMethodsDef,
  budgets: BudgetsDef,
  scheduledExpenses: ScheduledExpensesDef,
  financialSettings: FinancialSettingsDef,
};

/* ---------------------------------------------------------- row mapping */

type Row = Record<string, unknown>;

export function rowToRecord<T extends SyncedRecord>(def: EntityDef<T>, row: Row): T {
  const out: Record<string, unknown> = {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at ?? null,
    syncVersion: row.sync_version ?? 0,
    syncStatus: row.sync_status ?? 'pending',
  };
  for (const [key, cd] of Object.entries(def.columns) as [string, ColumnDef][]) {
    const v = row[cd.col];
    if (v === null || v === undefined) out[key] = null;
    else if (cd.kind === 'bool') out[key] = v === 1 || v === true;
    else if (cd.kind === 'json') {
      try {
        out[key] = JSON.parse(String(v));
      } catch {
        out[key] = null;
      }
    } else out[key] = v;
  }
  return out as T;
}

export function recordToRow<T extends SyncedRecord>(def: EntityDef<T>, rec: T): Row {
  const row: Row = {
    id: rec.id,
    created_at: rec.createdAt,
    updated_at: rec.updatedAt,
    deleted_at: rec.deletedAt,
    sync_version: rec.syncVersion,
    sync_status: rec.syncStatus,
  };
  for (const [key, cd] of Object.entries(def.columns) as [string, ColumnDef][]) {
    const v = (rec as Record<string, unknown>)[key];
    if (v === undefined || v === null) row[cd.col] = null;
    else if (cd.kind === 'bool') row[cd.col] = v ? 1 : 0;
    else if (cd.kind === 'json') row[cd.col] = JSON.stringify(v);
    else row[cd.col] = v;
  }
  return row;
}

/** Firestore payload: shared fields only (local-only columns are stripped). */
export function recordToRemoteData<T extends SyncedRecord>(def: EntityDef<T>, rec: T): Record<string, unknown> {
  const data: Record<string, unknown> = {
    [def.idField]: rec.id,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
    deletedAt: rec.deletedAt,
  };
  for (const [key, cd] of Object.entries(def.columns) as [string, ColumnDef][]) {
    if (cd.local) continue;
    const v = (rec as Record<string, unknown>)[key];
    data[key] = v === undefined ? null : v;
  }
  return data;
}

/** Build a local record from a Firestore payload, keeping local-only fields from `existing`. */
export function remoteDataToRecord<T extends SyncedRecord>(def: EntityDef<T>, id: string, data: Record<string, unknown>, syncVersion: number, existing: T | null): T {
  const out: Record<string, unknown> = {
    id,
    createdAt: Number(data.createdAt ?? Date.now()),
    updatedAt: Number(data.updatedAt ?? Date.now()),
    deletedAt: data.deletedAt == null ? null : Number(data.deletedAt),
    syncVersion,
    syncStatus: 'synced',
  };
  for (const [key, cd] of Object.entries(def.columns) as [string, ColumnDef][]) {
    if (cd.local) out[key] = existing ? (existing as Record<string, unknown>)[key] : null;
    else out[key] = data[key] ?? null;
  }
  // Image status derived from what the server knows when there is no local copy.
  if (def.name === 'transactions' && !out.receiptLocalUri) out.receiptStatus = out.receiptURL ? 'uploaded' : 'none';
  if (def.name === 'scheduledExpenses' && !out.attachmentLocalUri) out.attachmentStatus = out.attachmentURL ? 'uploaded' : 'none';
  return out as T;
}
