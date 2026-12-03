import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { LocalDatabase } from '@/database/repositories/localDatabase';
import { reminderPlan } from '@/features/scheduled-expenses/scheduling';
import type { ScheduledExpense } from '@/types/models';
import { parseISODate, type ISODate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { logger } from '@/utils/logger';

/** Device-local notification preferences (stored in the scope's app_settings table). */
export interface NotificationPrefs {
  enabled: boolean;
  paymentReminders: boolean;
  overdueAlerts: boolean;
  budgetAlerts: boolean;
  weeklySummary: boolean;
  /** Off by default: amounts can be sensitive on a lock screen. */
  showAmounts: boolean;
  reminderHour: number; // 0-23
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: false,
  paymentReminders: true,
  overdueAlerts: true,
  budgetAlerts: true,
  weeklySummary: false,
  showAmounts: false,
  reminderHour: 9,
};

const PREFS_KEY = 'notificationPrefs';
const WEEKLY_ID_KEY = 'weekly-summary';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

export async function loadPrefs(db: LocalDatabase): Promise<NotificationPrefs> {
  return { ...DEFAULT_NOTIFICATION_PREFS, ...(await db.getSetting<Partial<NotificationPrefs>>(PREFS_KEY, {})) };
}

export async function savePrefs(db: LocalDatabase, prefs: NotificationPrefs): Promise<void> {
  await db.setSetting(PREFS_KEY, prefs);
}

export async function permissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/** Ask only when the user turns reminders on — never at app launch. */
export async function requestPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Payment reminders & budget alerts',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } });
  return res.granted;
}

function at(date: ISODate, hour: number): Date {
  const d = parseISODate(date);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function schedule(title: string, body: string, when: Date, data: Record<string, string>): Promise<string | null> {
  if (when.getTime() <= Date.now() + 5_000) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title, body, data },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'reminders' },
  });
}

async function cancelFor(db: LocalDatabase, entityId: string) {
  const ids = await db.notificationIdsFor(entityId);
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
  await db.setNotificationIds(entityId, []);
}

function whenText(daysBefore: number): string {
  if (daysBefore === 0) return 'is due today';
  if (daysBefore === 1) return 'is due tomorrow';
  if (daysBefore === 7) return 'is due in one week';
  return `is due in ${daysBefore} days`;
}

/** Re-create the reminders of one scheduled expense (idempotent). */
export async function syncRemindersFor(db: LocalDatabase, item: ScheduledExpense): Promise<void> {
  try {
    await cancelFor(db, item.id);
    const prefs = await loadPrefs(db);
    if (!prefs.enabled || (await permissionStatus()) !== 'granted') return;
    const ids: string[] = [];
    const amount = prefs.showAmounts ? ` of ${formatMoney(item.amountMinor, item.currency)}` : '';
    if (prefs.paymentReminders) {
      for (const p of reminderPlan(item)) {
        const id = await schedule('Upcoming payment', `Your ${item.title}${amount} ${whenText(p.daysBefore)}.`, at(p.date, prefs.reminderHour), {
          url: '/expenses/upcoming',
        });
        if (id) ids.push(id);
      }
    }
    if (prefs.overdueAlerts && item.paymentStatus === 'upcoming' && item.deletedAt == null) {
      const d = at(item.dueDate, prefs.reminderHour);
      d.setDate(d.getDate() + 1);
      const id = await schedule('Payment overdue', `${item.title} is overdue. Mark it as paid once it's settled.`, d, { url: '/expenses/upcoming' });
      if (id) ids.push(id);
    }
    await db.setNotificationIds(item.id, ids);
  } catch (e) {
    logger.warn('notifications', 'Could not schedule reminders', e);
  }
}

export async function rescheduleAll(db: LocalDatabase, items: ScheduledExpense[]): Promise<void> {
  for (const item of items) await syncRemindersFor(db, item);
  await syncWeeklySummary(db);
}

export async function syncWeeklySummary(db: LocalDatabase): Promise<void> {
  try {
    await cancelFor(db, WEEKLY_ID_KEY);
    const prefs = await loadPrefs(db);
    if (!prefs.enabled || !prefs.weeklySummary || (await permissionStatus()) !== 'granted') return;
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: 'Your weekly Spendy check-in', body: 'See where your money went this week.', data: { url: '/(tabs)/analytics' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 19, minute: 0, channelId: 'reminders' },
    });
    await db.setNotificationIds(WEEKLY_ID_KEY, [id]);
  } catch (e) {
    logger.warn('notifications', 'Could not schedule weekly summary', e);
  }
}

/** Immediate budget threshold alert (deduplicated per budget/month/threshold). */
export async function notifyBudgetThreshold(
  db: LocalDatabase,
  args: { budgetId: string; month: string; threshold: number; categoryName: string; remainingMinor: number; currency: string },
): Promise<void> {
  try {
    const prefs = await loadPrefs(db);
    if (!prefs.enabled || !prefs.budgetAlerts || (await permissionStatus()) !== 'granted') return;
    if (!(await db.markBudgetAlertSent(args.budgetId, args.month, args.threshold))) return;
    const over = args.threshold >= 100;
    const remaining = prefs.showAmounts && !over ? ` You have ${formatMoney(Math.max(0, args.remainingMinor), args.currency)} left.` : '';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: over ? 'Budget reached' : 'Budget check',
        body: over ? `You've reached your ${args.categoryName} budget for this month.` : `You've used ${args.threshold}% of your ${args.categoryName} budget.${remaining}`,
        data: { url: '/(tabs)/budget' },
      },
      trigger: null,
    });
  } catch (e) {
    logger.warn('notifications', 'Budget alert failed', e);
  }
}

export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
}

/** Ask for permission (only when the user opts in) and turn notifications on if granted. */
export async function enableNotifications(db: LocalDatabase): Promise<boolean> {
  const ok = await requestPermission().catch(() => false);
  if (ok) {
    const prefs = await loadPrefs(db);
    if (!prefs.enabled) await savePrefs(db, { ...prefs, enabled: true });
  }
  return ok;
}
