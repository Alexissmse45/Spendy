import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Divider, IconBadge } from '@/components/common/Controls';
import { ErrorState, SuccessOverlay } from '@/components/common/Feedback';
import { DateField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { PaymentMethodPicker } from '@/components/forms/Pickers';
import { useData } from '@/contexts/DataContext';
import { displayStatus, recurrenceLabel, STATUS_LABEL } from '@/features/scheduled-expenses/scheduling';
import { useHideBalances } from '@/hooks/useFinance';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDate, today } from '@/utils/dates';
import { toAppError } from '@/utils/errors';
import { formatMoney } from '@/utils/money';
import { useStatusColor } from '@/hooks/useStatusColor';

export default function ScheduledDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const data = useData();
  const hidden = useHideBalances();
  const statusColor = useStatusColor();
  const [payOpen, setPayOpen] = useState(false);
  const [paidOn, setPaidOn] = useState<string | null>(today());
  const [pm, setPm] = useState<string | null>('pm_cash');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const item = data.scheduled.find((s) => s.id === id);
  if (!item || item.deletedAt != null) return <ErrorState message="This scheduled payment no longer exists." onRetry={() => router.back()} />;

  const cat = data.categoryById.get(item.categoryId);
  const status = displayStatus(item);
  const img = item.attachmentLocalUri ?? item.attachmentURL;

  const markPaid = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await data.markScheduledPaid(item.id, { paidOn: paidOn ?? today(), paymentMethodId: pm });
      setPayOpen(false);
      setSuccess(res.alreadyPaid ? 'Already marked as paid' : res.nextOccurrence ? `Paid · next due ${formatDate(res.nextOccurrence.dueDate)}` : 'Marked as paid');
    } catch (e) {
      Alert.alert('Not marked as paid', toAppError(e).userMessage);
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn: () => Promise<void>, after?: () => void) => {
    setBusy(true);
    try {
      await fn();
      after?.();
    } catch (e) {
      Alert.alert('Something went wrong', toAppError(e).userMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="Scheduled payment"
      back
      edges={['top', 'bottom']}
      footer={
        item.paymentStatus === 'upcoming' ? (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button title="Edit" variant="outline" icon="create-outline" onPress={() => router.push({ pathname: '/expenses/form', params: { id: item.id } })} style={{ flex: 1 }} />
            <Button title="Mark as paid" icon="checkmark-done" onPress={() => setPayOpen(true)} style={{ flex: 2 }} testID="mark-paid" />
          </View>
        ) : undefined
      }
    >
      <Card style={{ alignItems: 'center', gap: spacing.sm }}>
        <IconBadge icon={cat?.icon ?? 'calendar'} color={cat?.color ?? colors.primary} size={56} />
        <Text variant="title">{item.title}</Text>
        <Text variant="display">{formatMoney(item.amountMinor, item.currency, { hidden })}</Text>
        <View style={[styles.badge, { backgroundColor: `${statusColor(status)}22` }]}>
          <Text weight="700" style={{ color: statusColor(status) }}>
            {STATUS_LABEL[status]}
          </Text>
        </View>
      </Card>
      <Card>
        <Row label="Due" value={formatDate(item.dueDate)} />
        <Divider />
        <Row label="Category" value={cat?.name ?? '—'} />
        <Divider />
        <Row label="Repeats" value={recurrenceLabel(item.recurrence)} />
        <Divider />
        <Row label="Reminders" value={item.reminderSettings.enabled ? item.reminderSettings.daysBefore.map((d) => (d === 0 ? 'on the day' : `${d}d before`)).join(', ') : 'Off'} />
        {item.description ? (
          <>
            <Divider />
            <Row label="Notes" value={item.description} />
          </>
        ) : null}
        {item.paidTransactionId ? (
          <>
            <Divider />
            <Pressable onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.paidTransactionId! } })} accessibilityRole="link">
              <Row label="Payment" value="View transaction ›" />
            </Pressable>
          </>
        ) : null}
      </Card>
      {img ? (
        <Card>
          <Image source={{ uri: img }} style={{ width: '100%', height: 200, borderRadius: radius.md }} contentFit="cover" />
        </Card>
      ) : null}
      <View style={{ gap: spacing.sm }}>
        {item.paymentStatus === 'upcoming' ? (
          <Button title="Cancel this payment" variant="ghost" onPress={() => act(() => data.setScheduledStatus(item.id, 'cancelled'))} />
        ) : item.paymentStatus === 'cancelled' ? (
          <Button title="Reopen payment" variant="secondary" onPress={() => act(() => data.setScheduledStatus(item.id, 'upcoming'))} />
        ) : null}
        <Button
          title="Delete"
          variant="ghost"
          icon="trash-outline"
          onPress={() =>
            Alert.alert('Delete scheduled payment?', item.paymentStatus === 'paid' ? 'The payment transaction is kept.' : 'This removes only this occurrence.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => act(() => data.deleteScheduled(item.id), () => router.back()) },
            ])
          }
        />
      </View>

      <Modal visible={payOpen} transparent animationType="slide" onRequestClose={() => setPayOpen(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setPayOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.background }]}>
            <Text variant="subtitle">Mark “{item.title}” as paid</Text>
            <Text variant="caption" tone="muted">
              This records a {formatMoney(item.amountMinor, item.currency, { hidden })} expense and updates your balance.
              {item.recurrence.frequency !== 'none' ? ' The next occurrence will be scheduled automatically.' : ''}
            </Text>
            <DateField label="Paid on" value={paidOn} onChange={setPaidOn} />
            <PaymentMethodPicker methods={data.paymentMethods} value={pm} onChange={setPm} />
            <Button title="Confirm payment" icon="checkmark" loading={busy} onPress={markPaid} />
          </Pressable>
        </Pressable>
      </Modal>
      <SuccessOverlay visible={!!success} message={success ?? ''} onDone={() => setSuccess(null)} />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text tone="muted">{label}</Text>
      <Text weight="600" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.md },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { padding: spacing.lg, gap: spacing.md, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingBottom: 40 },
});
