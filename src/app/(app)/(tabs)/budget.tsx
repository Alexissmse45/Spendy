import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { IconBadge, ProgressBar } from '@/components/common/Controls';
import { Banner, EmptyState } from '@/components/common/Feedback';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { budgetProgress, type BudgetProgress } from '@/features/finance/calculations';
import { useHideBalances } from '@/hooks/useFinance';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { monthLabel, monthKey, today } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

export default function BudgetScreen() {
  const router = useRouter();
  const data = useData();
  const hidden = useHideBalances();
  const progress = useMemo(() => budgetProgress(data.budgets, data.transactions, today()), [data.budgets, data.transactions]);
  const overall = progress.find((p) => p.budget.categoryId == null);
  const perCategory = progress.filter((p) => p.budget.categoryId != null).sort((a, b) => b.percent - a.percent);
  const exceeded = progress.filter((p) => p.exceeded);

  return (
    <Screen title="Budget" tabBarSpace right={<Button title="Add" icon="add" size="sm" onPress={() => router.push('/budget/form')} />}>
      <Text tone="muted">{monthLabel(monthKey(today()))} · monthly limits reset on the 1st</Text>
      {exceeded.length ? (
        <Banner tone="warning" message={`${exceeded.length} budget${exceeded.length > 1 ? 's are' : ' is'} over the limit this month. Consider adjusting spending or the limit.`} />
      ) : null}
      {overall ? (
        <BudgetCard p={overall} title="Overall monthly budget" icon="wallet" color="#D99A42" hidden={hidden} currency={data.currency} onPress={() => router.push({ pathname: '/budget/form', params: { id: overall.budget.id } })} />
      ) : (
        <Card onPress={() => router.push({ pathname: '/budget/form', params: { overall: '1' } })} accessibilityLabel="Set an overall monthly budget">
          <View style={styles.row}>
            <Ionicons name="add-circle-outline" size={22} color="#D99A42" />
            <Text weight="600" style={{ flex: 1 }}>
              Set an overall monthly budget
            </Text>
          </View>
        </Card>
      )}
      {perCategory.map((p) => {
        const cat = data.categoryById.get(p.budget.categoryId!);
        return (
          <BudgetCard
            key={p.budget.id}
            p={p}
            title={cat?.name ?? 'Category'}
            icon={cat?.icon ?? 'pricetag'}
            color={cat?.color ?? '#D99A42'}
            hidden={hidden}
            currency={data.currency}
            onPress={() => router.push({ pathname: '/budget/form', params: { id: p.budget.id } })}
          />
        );
      })}
      {!progress.length ? (
        <EmptyState title="No budgets yet" message="Set spending limits, like ₱5,000 for Food, and get alerts at 50%, 75%, 90% and 100%." actionLabel="Create a budget" onAction={() => router.push('/budget/form')} />
      ) : null}
    </Screen>
  );
}

function BudgetCard({ p, title, icon, color, hidden, currency, onPress }: { p: BudgetProgress; title: string; icon: string; color: string; hidden: boolean; currency: string; onPress: () => void }) {
  const { colors } = useTheme();
  const barColor = p.exceeded ? colors.error : p.percent >= 90 ? colors.warning : color;
  return (
    <Card onPress={onPress} style={{ gap: spacing.sm }} accessibilityLabel={`${title} budget, ${Math.round(p.percent)} percent used`}>
      <View style={styles.row}>
        <IconBadge icon={icon} color={color} />
        <View style={{ flex: 1 }}>
          <Text weight="700">{title}</Text>
          <Text variant="caption" tone="muted">
            {formatMoney(p.spent, currency, { hidden })} of {formatMoney(p.budget.amountMinor, currency, { hidden })}
          </Text>
        </View>
        <Text weight="800" style={{ color: barColor }}>
          {Math.round(p.percent)}%
        </Text>
      </View>
      <ProgressBar ratio={p.percent / 100} color={barColor} />
      <Text variant="caption" tone={p.exceeded ? 'error' : 'muted'}>
        {p.exceeded ? `Over by ${formatMoney(-p.remaining, currency, { hidden })}` : `${formatMoney(p.remaining, currency, { hidden })} left`}
        {p.budget.alertThresholds.length ? ` · alerts at ${p.budget.alertThresholds.join('/')}%` : ' · alerts off'}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
