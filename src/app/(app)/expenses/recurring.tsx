import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { IconBadge } from '@/components/common/Controls';
import { EmptyState } from '@/components/common/Feedback';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { recurrenceLabel } from '@/features/scheduled-expenses/scheduling';
import { useHideBalances } from '@/hooks/useFinance';
import type { ScheduledExpense } from '@/types/models';
import { spacing } from '@/theme/colors';
import { relativeDayLabel } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

/** One row per recurring series, showing its next open occurrence. */
export default function Recurring() {
  const router = useRouter();
  const data = useData();
  const hidden = useHideBalances();
  const series = useMemo(() => {
    const map = new Map<string, { latest: ScheduledExpense; next: ScheduledExpense | null; paidCount: number }>();
    for (const s of data.scheduled) {
      if (s.deletedAt != null || s.recurrence.frequency === 'none') continue;
      const entry = map.get(s.seriesId) ?? { latest: s, next: null, paidCount: 0 };
      if (s.dueDate > entry.latest.dueDate) entry.latest = s;
      if (s.paymentStatus === 'upcoming' && (!entry.next || s.dueDate < entry.next.dueDate)) entry.next = s;
      if (s.paymentStatus === 'paid') entry.paidCount++;
      map.set(s.seriesId, entry);
    }
    return [...map.values()].sort((a, b) => ((a.next?.dueDate ?? '9') < (b.next?.dueDate ?? '9') ? -1 : 1));
  }, [data.scheduled]);
  const monthlyEquivalent = series.reduce((sum, s) => {
    const r = s.latest.recurrence;
    const perMonth = { daily: 30 / r.interval, weekly: 4.345 / r.interval, monthly: 1 / r.interval, yearly: 1 / (12 * r.interval), none: 0 }[r.frequency];
    return s.next ? sum + Math.round(s.latest.amountMinor * perMonth) : sum;
  }, 0);

  return (
    <Screen title="Recurring payments" back right={<Button title="Add" icon="add" size="sm" onPress={() => router.push({ pathname: '/expenses/form', params: { recurring: '1' } })} />}>
      {series.length ? (
        <Card>
          <Text variant="caption" tone="muted">
            Approximate monthly total of active recurring payments
          </Text>
          <Text variant="title">{formatMoney(monthlyEquivalent, data.currency, { hidden })}</Text>
        </Card>
      ) : null}
      {series.map(({ latest, next, paidCount }) => {
        const cat = data.categoryById.get(latest.categoryId);
        const target = next ?? latest;
        return (
          <Card key={latest.seriesId} onPress={() => router.push({ pathname: '/expenses/[id]', params: { id: target.id } })}>
            <View style={styles.row}>
              <IconBadge icon={cat?.icon ?? 'repeat'} color={cat?.color ?? '#D99A42'} />
              <View style={{ flex: 1 }}>
                <Text weight="700">{latest.title}</Text>
                <Text variant="caption" tone="muted">
                  {recurrenceLabel(latest.recurrence)} · {next ? `next ${relativeDayLabel(next.dueDate)}` : 'ended / no open occurrence'} · {paidCount} paid
                </Text>
              </View>
              <Text weight="700">{formatMoney(latest.amountMinor, latest.currency, { hidden })}</Text>
            </View>
          </Card>
        );
      })}
      {!series.length ? (
        <EmptyState icon="repeat" title="No recurring payments" message="Add rent, utilities, internet, subscriptions, insurance or loan payments that repeat." actionLabel="Add recurring payment" onAction={() => router.push({ pathname: '/expenses/form', params: { recurring: '1' } })} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md } });
