import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconBadge } from '@/components/common/Controls';
import { Text } from '@/components/common/Text';
import type { Category, Transaction } from '@/types/models';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { relativeDayLabel } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

export function TransactionRow({ tx, category, onPress, hidden }: { tx: Transaction; category?: Category; onPress?: () => void; hidden?: boolean }) {
  const { colors } = useTheme();
  const isIncome = tx.type === 'income';
  const title = tx.description || category?.name || 'Transaction';
  const amount = formatMoney(isIncome ? tx.amountMinor : -tx.amountMinor, tx.currency, { hidden, signed: true });
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${isIncome ? 'Income' : 'Expense'}, ${title}, ${category?.name ?? ''}, ${relativeDayLabel(tx.transactionDate)}, ${hidden ? 'amount hidden' : amount}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <IconBadge icon={category?.icon ?? 'pricetag'} color={category?.color ?? colors.primary} />
      <View style={{ flex: 1 }}>
        <Text weight="600" numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.meta}>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {relativeDayLabel(tx.transactionDate)} · {category?.name ?? 'Uncategorized'}
          </Text>
          {tx.receiptStatus !== 'none' ? <Ionicons name="receipt-outline" size={12} color={tx.receiptStatus === 'failed' ? colors.error : colors.textMuted} /> : null}
          {tx.syncStatus !== 'synced' ? (
            <Ionicons name={tx.syncStatus === 'failed' ? 'alert-circle-outline' : 'cloud-upload-outline'} size={12} color={tx.syncStatus === 'failed' ? colors.error : colors.warning} />
          ) : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text weight="700" style={{ color: isIncome ? colors.positive : colors.error }}>
          {amount}
        </Text>
        <Ionicons name={isIncome ? 'arrow-down-circle' : 'arrow-up-circle'} size={14} color={isIncome ? colors.positive : colors.error} accessibilityElementsHidden />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: 60 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
