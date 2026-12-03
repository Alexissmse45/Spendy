import type { Recurrence, TransactionType } from '@/types/models';
import { isValidISODate, type ISODate } from '@/utils/dates';
import { parseAmountToMinor } from '@/utils/money';

export type FieldErrors<K extends string> = Partial<Record<K, string>>;
export type ValidationResult<T, K extends string> = { ok: true; value: T } | { ok: false; errors: FieldErrors<K> };

const AMOUNT_MESSAGES = {
  empty: 'Enter an amount.',
  invalid: 'Enter a valid number, e.g. 150 or 150.50.',
  precision: 'Use at most 2 decimal places.',
  too_large: 'That amount is too large.',
} as const;

export function validateAmount(input: string): { minor?: number; error?: string } {
  const r = parseAmountToMinor(input);
  if (!r.ok) return { error: AMOUNT_MESSAGES[r.reason] };
  if (r.minor <= 0) return { error: 'Amount must be greater than zero.' };
  return { minor: r.minor };
}

export function validateOptionalAmount(input: string, opts: { allowZero?: boolean; allowNegative?: boolean } = {}): { minor: number | null; error?: string } {
  const trimmed = input.trim();
  if (trimmed === '') return { minor: null };
  const negative = opts.allowNegative && trimmed.startsWith('-');
  const r = parseAmountToMinor(negative ? trimmed.slice(1) : trimmed);
  if (!r.ok) return { minor: null, error: AMOUNT_MESSAGES[r.reason] };
  if (r.minor === 0 && !opts.allowZero) return { minor: null, error: 'Amount must be greater than zero.' };
  return { minor: negative ? -r.minor : r.minor };
}

export interface TransactionFormInput {
  type: TransactionType | null;
  amount: string;
  categoryId: string | null;
  transactionDate: ISODate | null;
  description: string;
  paymentMethodId: string | null;
}

export interface ValidTransaction {
  type: TransactionType;
  amountMinor: number;
  categoryId: string;
  transactionDate: ISODate;
  description: string;
  paymentMethodId: string | null;
}

type TxField = 'type' | 'amount' | 'categoryId' | 'transactionDate' | 'description';

export function validateTransaction(input: TransactionFormInput): ValidationResult<ValidTransaction, TxField> {
  const errors: FieldErrors<TxField> = {};
  if (input.type !== 'expense' && input.type !== 'income') errors.type = 'Choose expense or income.';
  const amt = validateAmount(input.amount);
  if (amt.error) errors.amount = amt.error;
  if (!input.categoryId) errors.categoryId = 'Choose a category.';
  if (!input.transactionDate || !isValidISODate(input.transactionDate)) errors.transactionDate = 'Choose a valid date.';
  const description = input.description.trim();
  if (description.length > 200) errors.description = 'Keep the description under 200 characters.';
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      type: input.type!,
      amountMinor: amt.minor!,
      categoryId: input.categoryId!,
      transactionDate: input.transactionDate!,
      description,
      paymentMethodId: input.paymentMethodId,
    },
  };
}

export interface ScheduledFormInput {
  title: string;
  amount: string;
  categoryId: string | null;
  dueDate: ISODate | null;
  description: string;
  recurrence: Recurrence;
}

type SchedField = 'title' | 'amount' | 'categoryId' | 'dueDate' | 'description' | 'recurrence';

export function validateScheduled(input: ScheduledFormInput): ValidationResult<Omit<ScheduledFormInput, 'amount'> & { amountMinor: number; dueDate: ISODate; categoryId: string }, SchedField> {
  const errors: FieldErrors<SchedField> = {};
  const title = input.title.trim();
  if (!title) errors.title = 'Give this payment a name, e.g. "Internet bill".';
  else if (title.length > 80) errors.title = 'Keep the name under 80 characters.';
  const amt = validateAmount(input.amount);
  if (amt.error) errors.amount = amt.error;
  if (!input.categoryId) errors.categoryId = 'Choose a category.';
  if (!input.dueDate || !isValidISODate(input.dueDate)) errors.dueDate = 'Choose a due date.';
  if (input.description.trim().length > 200) errors.description = 'Keep the description under 200 characters.';
  const r = input.recurrence;
  if (r.frequency !== 'none') {
    if (!Number.isInteger(r.interval) || r.interval < 1 || r.interval > 365) errors.recurrence = 'Repeat interval must be between 1 and 365.';
    else if (r.until && (!isValidISODate(r.until) || (input.dueDate && r.until < input.dueDate))) errors.recurrence = 'The end date must be after the first due date.';
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { ...input, title, description: input.description.trim(), amountMinor: amt.minor!, dueDate: input.dueDate!, categoryId: input.categoryId! },
  };
}

export function validateThresholds(input: string): { value?: number[]; error?: string } {
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { value: [] };
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 200)) return { error: 'Use whole percentages between 1 and 200, separated by commas.' };
  return { value: [...new Set(nums)].sort((a, b) => a - b) };
}

export function validateName(input: string, label = 'Name', max = 40): { value?: string; error?: string } {
  const v = input.trim();
  if (!v) return { error: `${label} is required.` };
  if (v.length > max) return { error: `${label} must be at most ${max} characters.` };
  return { value: v };
}

export function validatePin(pin: string): string | null {
  if (!/^\d{4,6}$/.test(pin)) return 'PIN must be 4 to 6 digits.';
  if (/^(\d)\1+$/.test(pin)) return 'Avoid PINs with all the same digit.';
  if ('0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'Avoid sequential PINs like 1234.';
  return null;
}
