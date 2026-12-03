import type { ISODate } from '@/utils/dates';

export type SyncStatus = 'synced' | 'pending' | 'failed';

/** Fields every synchronised record carries. Timestamps are epoch ms. */
export interface SyncedRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  /** Tombstone: soft-deleted records stay until synced so deletes propagate. */
  deletedAt: number | null;
  /** Version last confirmed by the server. 0 = never synced. */
  syncVersion: number;
  syncStatus: SyncStatus;
}

export type TransactionType = 'expense' | 'income';
export type ImageStatus = 'none' | 'local' | 'uploading' | 'uploaded' | 'failed';

export interface Transaction extends SyncedRecord {
  type: TransactionType;
  amountMinor: number;
  currency: string;
  categoryId: string;
  description: string;
  paymentMethodId: string | null;
  transactionDate: ISODate;
  receiptURL: string | null;
  receiptPublicId: string | null;
  /** Local-only: on-device copy of the receipt, kept until upload succeeds. */
  receiptLocalUri: string | null;
  receiptStatus: ImageStatus;
  /** Set when this transaction was created by "Mark as paid". */
  scheduledExpenseId: string | null;
}

export interface Category extends SyncedRecord {
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
}

export interface PaymentMethod extends SyncedRecord {
  name: string;
  icon: string;
  isDefault: boolean;
}

export type BudgetPeriod = 'monthly';

export interface Budget extends SyncedRecord {
  /** null = overall monthly budget */
  categoryId: string | null;
  amountMinor: number;
  currency: string;
  period: BudgetPeriod;
  startDate: ISODate;
  endDate: ISODate | null;
  /** Alert thresholds in percent, e.g. [50, 75, 90, 100] */
  alertThresholds: number[];
}

export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export interface Recurrence {
  frequency: RecurrenceFrequency;
  /** every N units — "custom" recurrence (e.g. every 2 weeks, every 3 months) */
  interval: number;
  /** optional last date for the series */
  until: ISODate | null;
}

/** Stored status. "Due soon" and "Overdue" are derived from the due date. */
export type StoredPaymentStatus = 'upcoming' | 'paid' | 'cancelled';
export type PaymentStatus = 'upcoming' | 'due_soon' | 'overdue' | 'paid' | 'cancelled';

export interface ReminderSettings {
  enabled: boolean;
  /** days before due date; 0 = on the due date */
  daysBefore: number[];
}

export interface ScheduledExpense extends SyncedRecord {
  title: string;
  amountMinor: number;
  currency: string;
  categoryId: string;
  dueDate: ISODate;
  description: string;
  recurrence: Recurrence;
  paymentStatus: StoredPaymentStatus;
  reminderSettings: ReminderSettings;
  attachmentURL: string | null;
  attachmentPublicId: string | null;
  attachmentLocalUri: string | null;
  attachmentStatus: ImageStatus;
  /** Transaction created when marked as paid (prevents double payment). */
  paidTransactionId: string | null;
  /** First occurrence of a recurring series (self for the first one). */
  seriesId: string;
}

export interface PrivacySettings {
  hideBalances: boolean;
  protectFinancialOverview: boolean;
}

export interface FinancialSettings extends SyncedRecord {
  monthlySalaryMinor: number | null;
  additionalIncomeMinor: number | null;
  startingBalanceMinor: number | null;
  savingsGoalMinor: number | null;
  monthlyBudgetMinor: number | null;
  currency: string;
  privacySettings: PrivacySettings;
}

export const FINANCIAL_SETTINGS_ID = 'default';

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  provider: string;
}
