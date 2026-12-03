import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Divider, IconBadge } from '@/components/common/Controls';
import { Banner, ErrorState } from '@/components/common/Feedback';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { useHideBalances } from '@/hooks/useFinance';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDate } from '@/utils/dates';
import { toAppError } from '@/utils/errors';
import { formatMoney } from '@/utils/money';

const SYNC_TEXT = { synced: 'Synced', pending: 'Waiting to sync', failed: 'Sync failed — will retry' } as const;
const RECEIPT_TEXT = { none: '', local: 'Saved on device · uploads when online', uploading: 'Uploading…', uploaded: 'Uploaded to cloud', failed: 'Upload failed · kept on device' } as const;

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const data = useData();
  const hidden = useHideBalances();
  const [viewer, setViewer] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const tx = data.transactions.find((t) => t.id === id);
  if (!tx) return <ErrorState message="This transaction no longer exists. It may have been deleted on another device." onRetry={() => router.back()} />;

  const cat = data.categoryById.get(tx.categoryId);
  const pm = tx.paymentMethodId ? data.paymentMethodById.get(tx.paymentMethodId) : null;
  const img = tx.receiptLocalUri ?? tx.receiptURL;
  const isIncome = tx.type === 'income';

  const remove = () =>
    Alert.alert('Delete transaction?', tx.scheduledExpenseId ? 'This was created by "Mark as paid". Deleting it reopens the scheduled payment.' : 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await data.deleteTransaction(tx.id);
            router.back();
          } catch (e) {
            Alert.alert('Not deleted', toAppError(e).userMessage);
            setDeleting(false);
          }
        },
      },
    ]);

  return (
    <Screen
      title="Transaction"
      back
      edges={['top', 'bottom']}
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button title="Delete" variant="outline" icon="trash-outline" onPress={remove} loading={deleting} style={{ flex: 1 }} />
          <Button title="Edit" icon="create-outline" onPress={() => router.push({ pathname: '/transaction/edit/[id]', params: { id: tx.id } })} style={{ flex: 1 }} />
        </View>
      }
    >
      <Card style={{ alignItems: 'center', gap: spacing.sm }}>
        <IconBadge icon={cat?.icon ?? 'pricetag'} color={cat?.color ?? colors.primary} size={56} />
        <Text variant="display" style={{ color: isIncome ? colors.positive : colors.error }}>
          {formatMoney(isIncome ? tx.amountMinor : -tx.amountMinor, tx.currency, { hidden, signed: true })}
        </Text>
        <Text tone="muted">{tx.description || cat?.name}</Text>
      </Card>
      {tx.syncStatus === 'failed' ? <Banner tone="warning" message="This change hasn't reached the cloud yet. Spendy will keep retrying." actionLabel="Sync now" onAction={data.syncNow} /> : null}
      <Card>
        <Detail label="Type" value={isIncome ? 'Income' : 'Expense'} />
        <Divider />
        <Detail label="Category" value={cat?.name ?? 'Uncategorized'} />
        <Divider />
        <Detail label="Date" value={formatDate(tx.transactionDate)} />
        <Divider />
        <Detail label="Payment method" value={pm ? pm.name + (pm.deletedAt ? ' (removed)' : '') : '—'} />
        {tx.scheduledExpenseId ? (
          <>
            <Divider />
            <Detail label="Source" value="Scheduled payment" />
          </>
        ) : null}
        {!data.isGuest ? (
          <>
            <Divider />
            <Detail label="Sync" value={SYNC_TEXT[tx.syncStatus]} />
          </>
        ) : null}
      </Card>
      {img ? (
        <Card style={{ gap: spacing.sm }}>
          <Text weight="700">Receipt</Text>
          <Pressable accessibilityRole="imagebutton" accessibilityLabel="Open receipt" onPress={() => setViewer(true)}>
            <Image source={{ uri: img }} style={styles.receipt} contentFit="cover" transition={150} />
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={tx.receiptStatus === 'failed' ? 'alert-circle-outline' : 'cloud-outline'} size={14} color={tx.receiptStatus === 'failed' ? colors.error : colors.textMuted} />
            <Text variant="caption" tone={tx.receiptStatus === 'failed' ? 'error' : 'muted'} style={{ flex: 1 }}>
              {data.isGuest ? 'Temporary (guest mode)' : RECEIPT_TEXT[tx.receiptStatus]}
            </Text>
            {tx.receiptStatus === 'failed' ? <Button title="Retry upload" size="sm" variant="secondary" onPress={data.retryUploads} /> : null}
          </View>
        </Card>
      ) : null}
      <Modal visible={viewer} transparent animationType="fade" onRequestClose={() => setViewer(false)}>
        <Pressable style={styles.viewer} onPress={() => setViewer(false)}>
          {img ? <Image source={{ uri: img }} style={{ width: '100%', height: '85%' }} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text tone="muted">{label}</Text>
      <Text weight="600" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.md },
  receipt: { width: '100%', height: 220, borderRadius: radius.md },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
});
