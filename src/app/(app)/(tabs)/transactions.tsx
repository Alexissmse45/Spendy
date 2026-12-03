import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chip, ChipRow, Segmented } from '@/components/common/Controls';
import { EmptyState } from '@/components/common/Feedback';
import { TextField } from '@/components/common/Fields';
import { SyncIndicator } from '@/components/common/SyncIndicator';
import { Text } from '@/components/common/Text';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { useData } from '@/contexts/DataContext';
import { totals } from '@/features/finance/calculations';
import { useHideBalances } from '@/hooks/useFinance';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { addMonths, inRange, monthRange, relativeDayLabel, today, type DateRange } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

type Period = 'month' | 'last' | 'all';

export default function Transactions() {
  const { colors } = useTheme();
  const router = useRouter();
  const data = useData();
  const hidden = useHideBalances();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<'all' | 'expense' | 'income'>('all');
  const [period, setPeriod] = useState<Period>('month');
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const range: DateRange | null = period === 'month' ? monthRange(today()) : period === 'last' ? monthRange(addMonths(today(), -1)) : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.transactions.filter((t) => {
      if (type !== 'all' && t.type !== type) return false;
      if (categoryId && t.categoryId !== categoryId) return false;
      if (range && !inRange(t.transactionDate, range)) return false;
      if (q) {
        const cat = data.categoryById.get(t.categoryId)?.name ?? '';
        const pm = t.paymentMethodId ? (data.paymentMethodById.get(t.paymentMethodId)?.name ?? '') : '';
        const amount = (t.amountMinor / 100).toFixed(2);
        if (![t.description, cat, pm, amount].some((s) => s.toLowerCase().includes(q))) return false;
      }
      return true;
    });
  }, [data.transactions, data.categoryById, data.paymentMethodById, query, type, categoryId, range?.start, range?.end]); // eslint-disable-line react-hooks/exhaustive-deps

  const sections = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const t of filtered) map.set(t.transactionDate, [...(map.get(t.transactionDate) ?? []), t]);
    return [...map.entries()].map(([date, items]) => ({ title: date, data: items }));
  }, [filtered]);

  const sum = totals(filtered);
  const usedCategories = useMemo(() => {
    const ids = new Set(data.transactions.map((t) => t.categoryId));
    return data.categories.filter((c) => ids.has(c.id) && (type === 'all' || c.type === type));
  }, [data.transactions, data.categories, type]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 130 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: spacing.md, paddingBottom: spacing.sm }}>
            <View style={styles.header}>
              <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">
                Transactions
              </Text>
              <SyncIndicator />
            </View>
            <TextField icon="search" placeholder="Search description, category, amount…" value={query} onChangeText={setQuery} returnKeyType="search" accessibilityLabel="Search transactions" />
            <Segmented
              value={type}
              onChange={(v) => {
                setType(v);
                setCategoryId(null);
              }}
              options={[
                { value: 'all', label: 'All' },
                { value: 'expense', label: 'Expenses' },
                { value: 'income', label: 'Income' },
              ]}
            />
            <ChipRow>
              <Chip label="This month" selected={period === 'month'} onPress={() => setPeriod('month')} />
              <Chip label="Last month" selected={period === 'last'} onPress={() => setPeriod('last')} />
              <Chip label="All time" selected={period === 'all'} onPress={() => setPeriod('all')} />
            </ChipRow>
            {usedCategories.length ? (
              <ChipRow>
                {usedCategories.map((c) => (
                  <Chip key={c.id} label={c.name} icon={c.icon} color={c.color} selected={categoryId === c.id} onPress={() => setCategoryId(categoryId === c.id ? null : c.id)} />
                ))}
              </ChipRow>
            ) : null}
            <View style={styles.summary}>
              <Text variant="caption" tone="positive">
                In {formatMoney(sum.income, data.currency, { hidden })}
              </Text>
              <Text variant="caption" tone="error">
                Out {formatMoney(sum.expenses, data.currency, { hidden })}
              </Text>
              <Text variant="caption" weight="700">
                Net {formatMoney(sum.net, data.currency, { hidden, signed: true })}
              </Text>
            </View>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="caption" tone="muted" weight="700" style={{ marginTop: spacing.md }}>
            {relativeDayLabel(section.title)}
          </Text>
        )}
        renderItem={({ item }) => (
          <TransactionRow tx={item} category={data.categoryById.get(item.categoryId)} hidden={hidden} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.id } })} />
        )}
        ListEmptyComponent={
          data.transactions.length ? (
            <EmptyState icon="search" title="No matches" message="Try a different search or filter." />
          ) : (
            <EmptyState title="No transactions yet" message="Record your first expense or income." actionLabel="Add transaction" onAction={() => router.push('/transaction/add')} />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: spacing.sm },
  summary: { flexDirection: 'row', justifyContent: 'space-between' },
});
