import type { TransactionType } from '@/types/models';

/**
 * Default categories and payment methods. IDs are stable strings so every device
 * seeds identical records and sync never creates duplicates of the defaults.
 * `icon` is an Ionicons glyph name.
 */
export interface DefaultCategory {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
}

export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategory[] = [
  { id: 'exp_food', name: 'Food and Dining', type: 'expense', icon: 'fast-food', color: '#D99A42' },
  { id: 'exp_transport', name: 'Transportation', type: 'expense', icon: 'bus', color: '#4E7AC7' },
  { id: 'exp_shopping', name: 'Shopping', type: 'expense', icon: 'bag-handle', color: '#C2577A' },
  { id: 'exp_bills', name: 'Bills and Utilities', type: 'expense', icon: 'flash', color: '#E6A23C' },
  { id: 'exp_housing', name: 'Housing', type: 'expense', icon: 'home', color: '#754326' },
  { id: 'exp_health', name: 'Healthcare', type: 'expense', icon: 'medkit', color: '#D9534F' },
  { id: 'exp_education', name: 'Education', type: 'expense', icon: 'school', color: '#8E6CC0' },
  { id: 'exp_entertainment', name: 'Entertainment', type: 'expense', icon: 'film', color: '#2C9AA0' },
  { id: 'exp_groceries', name: 'Groceries', type: 'expense', icon: 'cart', color: '#27865A' },
  { id: 'exp_subscriptions', name: 'Subscriptions', type: 'expense', icon: 'repeat', color: '#5B6BBF' },
  { id: 'exp_personal', name: 'Personal Care', type: 'expense', icon: 'sparkles', color: '#B5739D' },
  { id: 'exp_travel', name: 'Travel', type: 'expense', icon: 'airplane', color: '#3A8FB7' },
  { id: 'exp_other', name: 'Other', type: 'expense', icon: 'ellipsis-horizontal', color: '#9C8B78' },
];

export const DEFAULT_INCOME_CATEGORIES: DefaultCategory[] = [
  { id: 'inc_salary', name: 'Salary', type: 'income', icon: 'briefcase', color: '#27865A' },
  { id: 'inc_freelance', name: 'Freelance', type: 'income', icon: 'laptop', color: '#2C9AA0' },
  { id: 'inc_business', name: 'Business', type: 'income', icon: 'storefront', color: '#D99A42' },
  { id: 'inc_allowance', name: 'Allowance', type: 'income', icon: 'wallet', color: '#754326' },
  { id: 'inc_bonus', name: 'Bonus', type: 'income', icon: 'gift', color: '#C2577A' },
  { id: 'inc_investment', name: 'Investment', type: 'income', icon: 'trending-up', color: '#4E7AC7' },
  { id: 'inc_other', name: 'Other', type: 'income', icon: 'ellipsis-horizontal', color: '#9C8B78' },
];

export const DEFAULT_PAYMENT_METHODS = [
  { id: 'pm_cash', name: 'Cash', icon: 'cash' },
  { id: 'pm_gcash', name: 'GCash', icon: 'phone-portrait' },
  { id: 'pm_maya', name: 'Maya', icon: 'phone-portrait-outline' },
  { id: 'pm_bank', name: 'Bank Transfer', icon: 'business' },
  { id: 'pm_debit', name: 'Debit Card', icon: 'card' },
  { id: 'pm_credit', name: 'Credit Card', icon: 'card-outline' },
  { id: 'pm_other', name: 'Other', icon: 'ellipsis-horizontal' },
];

export const DEFAULT_ALERT_THRESHOLDS = [50, 75, 90, 100];
export const DEFAULT_REMINDER_DAYS = [1];
export const REMINDER_OPTIONS = [
  { days: 7, label: '1 week before' },
  { days: 3, label: '3 days before' },
  { days: 1, label: '1 day before' },
  { days: 0, label: 'On the due date' },
];

/** Upcoming items due within this many days are shown as "Due soon". */
export const DUE_SOON_DAYS = 3;

export const CATEGORY_ICON_CHOICES = [
  'fast-food', 'cafe', 'bus', 'car', 'bag-handle', 'flash', 'home', 'medkit', 'school', 'film', 'cart', 'repeat',
  'sparkles', 'airplane', 'paw', 'barbell', 'game-controller', 'gift', 'heart', 'shirt', 'build', 'wifi',
  'briefcase', 'laptop', 'storefront', 'wallet', 'trending-up', 'cash', 'card', 'ellipsis-horizontal',
];
export const CATEGORY_COLOR_CHOICES = ['#D99A42', '#754326', '#27865A', '#4E7AC7', '#C2577A', '#8E6CC0', '#2C9AA0', '#D9534F', '#E6A23C', '#9C8B78'];
