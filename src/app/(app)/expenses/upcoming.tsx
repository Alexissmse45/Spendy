import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Chip, ChipRow, IconBadge } from '@/components/common/Controls';
import { EmptyState } from '@/components/common/Feedback';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { displayStatus, recurrenceLabel, STATUS_LABEL } from '@/features/scheduled-expenses/scheduling';
import { useFinanceSummary, useHideBalances } from '@/hooks/useFinance';
import { useStatusColor } from '@/hooks/useStatusColor';
import { spacing, radius } from '@/theme/colors';
import { relativeDayLabel, today } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

type Filter = 'open' | 'paid' | 'cancelled';

export default function Upcoming() {
  const router = useRouter();
  const data = useData();
  const hidden = useHideBalances();
  const summary = useFinanceSummary();
  const statusColor = useStatusColor();
  const [filter, setFilter] = useState<Filter>('open');

  const items = useMemo(() => {
    const t = today();
    return data.scheduled
      .filter((s) => s.deletedAt == null)
      .filter((s) => (filter === 'open' ? s.paymentStatus === 'upcoming' : s.paymentStatus === filter))
      .map((s) => ({ ...s, status: displayStatus(s, t) }))
      .sort((a, b) => (filter === 'open' ? (a.dueDate < b.dueDate ? -1 : 1) : a.dueDate < b.dueDate ? 1 : -1));
  }, [data.scheduled, filter]);

  return (
    <Screen title="Upcoming payments" back right={<Button title="Add" icon="add" size="sm" onPress={() => router.push('/expenses/form')} />}>
      <Card style={{ gap: 4 }}>
        <Text variant="caption" tone="muted">
          Projected balance after unpaid items due in the next {summary.projectionDays} days
        </Text>
        <Text variant="title">{formatMoney(summary.projected, data.currency, { hidden })}</Text>
        <Text variant="caption" tone="muted">
          Available now {formatMoney(summary.available.amount, data.currency, { hidden })} · scheduled {formatMoney(summary.upcomingTotal, data.currency, { hidden })}. Unpaid items are not deducted from your
          actual balance.
        </Text>
      </Card>
      <ChipRow>
        <Chip label="Open" selected={filter === 'open'} onPress={() => setFilter('open')} />
        <Chip label="Paid" selected={filter === 'paid'} onPress={() => setFilter('paid')} />
        <Chip label="Cancelled" selected={filter === 'cancelled'} onPress={() => setFilter('cancelled')} />
        <Chip label="Recurring ›" icon="repeat" onPress={() => router.push('/expenses/recurring')} />
      </ChipRow>
      {items.length ? (
        items.map((s) => {
          const cat = data.categoryById.get(s.categoryId);
          return (
            <Card key={s.id} onPress={() => router.push({ pathname: '/expenses/[id]', params: { id: s.id } })} accessibilityLabel={`${s.title}, ${STATUS_LABEL[s.status]}, due ${relativeDayLabel(s.dueDate)}`}>
              <View style={styles.row}>
                <IconBadge icon={cat?.icon ?? 'calendar'} color={cat?.color ?? '#D99A42'} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text weight="700">{s.title}</Text>
                  <Text variant="caption" tone="muted">
                    {relativeDayLabel(s.dueDate)} · {recurrenceLabel(s.recurrence)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text weight="700">{formatMoney(s.amountMinor, s.currency, { hidden })}</Text>
                  <View style={[styles.badge, { backgroundColor: `${statusColor(s.status)}22` }]}>
                    <Text variant="small" style={{ color: statusColor(s.status) }}>
                      {STATUS_LABEL[s.status]}
                    </Text>
                  </View>
                </View>
                {s.reminderSettings.enabled ? <Ionicons name="notifications-outline" size={14} color="#7A6556" /> : null}
              </View>
            </Card>
          );
        })
      ) : (
        <EmptyState
          icon="calendar-outline"
          title={filter === 'open' ? 'No upcoming payments' : `No ${filter} payments`}
          message="Plan rent, bills and subscriptions ahead of time and get reminded before they're due."
          actionLabel={filter === 'open' ? 'Schedule a payment' : undefined}
          onAction={() => router.push('/expenses/form')}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
});
