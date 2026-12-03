import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Card } from '@/components/common/Card';
import { Chip, ChipRow, Divider } from '@/components/common/Controls';
import { Banner, LoadingView } from '@/components/common/Feedback';
import { FieldLabel, SwitchRow } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import {
  DEFAULT_NOTIFICATION_PREFS,
  loadPrefs,
  permissionStatus,
  requestPermission,
  rescheduleAll,
  savePrefs,
  type NotificationPrefs,
} from '@/services/notifications/notifications';

export default function NotificationSettings() {
  const data = useData();
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');

  useEffect(() => {
    if (!data.db) return;
    loadPrefs(data.db).then(setPrefs);
    permissionStatus().then(setPerm).catch(() => undefined);
  }, [data.db]);

  const update = async (patch: Partial<NotificationPrefs>) => {
    if (!data.db || !prefs) return;
    let next = { ...prefs, ...patch };
    if (patch.enabled) {
      const ok = await requestPermission().catch(() => false);
      setPerm(ok ? 'granted' : await permissionStatus());
      if (!ok) next = { ...next, enabled: false };
    }
    setPrefs(next);
    await savePrefs(data.db, next);
    await rescheduleAll(data.db, data.scheduled); // apply immediately (also cancels when disabled)
  };

  if (!prefs) return <LoadingView />;
  const p = prefs ?? DEFAULT_NOTIFICATION_PREFS;
  return (
    <Screen title="Notifications" back>
      {perm === 'denied' ? (
        <Banner tone="warning" message="Notifications are blocked for Spendy in your device settings. The app keeps working without them." actionLabel="Open settings" onAction={() => Linking.openSettings()} />
      ) : null}
      <Card>
        <SwitchRow label="Allow notifications" description="Spendy only asks for permission when you turn this on." value={p.enabled} onChange={(v) => update({ enabled: v })} />
      </Card>
      <View style={{ opacity: p.enabled ? 1 : 0.5 }} pointerEvents={p.enabled ? 'auto' : 'none'}>
        <Card>
          <SwitchRow label="Upcoming payment reminders" value={p.paymentReminders} onChange={(v) => update({ paymentReminders: v })} />
          <Divider />
          <SwitchRow label="Overdue alerts" description="The day after an unpaid item's due date." value={p.overdueAlerts} onChange={(v) => update({ overdueAlerts: v })} />
          <Divider />
          <SwitchRow label="Budget threshold alerts" description="When spending crosses your budget's alert percentages." value={p.budgetAlerts} onChange={(v) => update({ budgetAlerts: v })} />
          <Divider />
          <SwitchRow label="Weekly check-in" description="Mondays at 7 PM, without amounts." value={p.weeklySummary} onChange={(v) => update({ weeklySummary: v })} />
          <Divider />
          <SwitchRow label="Show amounts in notifications" description="Off by default — amounts could be visible on your lock screen. Salary is never included." value={p.showAmounts} onChange={(v) => update({ showAmounts: v })} />
        </Card>
        <View style={{ marginTop: 16 }}>
          <FieldLabel label="Reminder time" />
          <ChipRow>
            {[7, 8, 9, 12, 18, 20].map((h) => (
              <Chip key={h} label={`${((h + 11) % 12) + 1}:00 ${h < 12 ? 'AM' : 'PM'}`} selected={p.reminderHour === h} onPress={() => update({ reminderHour: h })} />
            ))}
          </ChipRow>
        </View>
      </View>
      <Text variant="caption" tone="muted">
        Reminder timing per payment (1 week, 3 days, 1 day before, or on the due date) is set on each scheduled payment. Notification settings are stored on this device.
      </Text>
    </Screen>
  );
}
