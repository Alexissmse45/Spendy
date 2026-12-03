import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarChart, DonutChart, LineChart } from '@/components/charts/Charts';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Chip, ChipRow, ProgressBar, Section } from '@/components/common/Controls';
import { EmptyState } from '@/components/common/Feedback';
import { DateField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { categoryTotals, comparePeriods, dailyTotals, monthlyTotals, savingsProgress, totals } from '@/features/finance/calculations';
import { useHideBalances } from '@/hooks/useFinance';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { addMonths, daysBetween, formatDate, monthRange, shortMonth, today, weekRange, yearRange, type DateRange } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

type Period = 'week' | 'month' | 'year' | 'custom';

export default function Analytics() {
  const { colors } = useTheme();
  const router = useRouter();
  const data = useData();
  const hidden = useHideBalances();
  const [period, setPeriod] = useState<Period>('month');
  const [custom, setCustom] = useState<DateRange>({ start: monthRange().start, end: today() });
  const c = data.currency;

  const range: DateRange = period === 'week' ? weekRange() : period === 'month' ? monthRange() : period === 'year' ? yearRange() : custom;
  const customInvalid = period === 'custom' && custom.start > custom.end;

  const stats = useMemo(() => {
    const t = totals(data.transactions, range);
    const cats = categoryTotals(data.transactions, 'expense', range);
    const days = daysBetween(range.start, range.end);
    const daily =
      days <= 62
        ? dailyTotals(data.transactions, range).map((d) => ({ label: d.date.slice(5).replace('-', '/'), value: d.amount }))
        : monthlyTotals(data.transactions, Math.min(12, Math.ceil(days / 30)), range.end).map((m) => ({ label: shortMonth(m.month), value: m.expenses }));
    const months = monthlyTotals(data.transactions, 6);
    const thisMonth = totals(data.transactions, monthRange());
    const lastMonth = totals(data.transactions, monthRange(addMonths(today(), -1)));
    return { t, cats, daily, months, thisMonth, lastMonth, cmp: comparePeriods(thisMonth.expenses, lastMonth.expenses) };
  }, [data.transactions, range.start, range.end]); // eslint-disable-line react-hooks/exhaustive-deps

  const top = stats.cats[0];
  const topCat = top ? data.categoryById.get(top.categoryId) : undefined;
  const savings = savingsProgress(stats.thisMonth.net, data.settings?.savingsGoalMinor ?? null);
  const hasData = stats.t.income > 0 || stats.t.expenses > 0;

  return (
    <Screen title="Analytics" tabBarSpace right={!data.isGuest ? <Button title="Export" size="sm" variant="secondary" icon="download-outline" onPress={() => router.push('/settings/reports')} /> : undefined}>
      <ChipRow>
        {(['week', 'month', 'year', 'custom'] as Period[]).map((p) => (
          <Chip key={p} label={{ week: 'This week', month: 'This month', year: 'This year', custom: 'Custom' }[p]} selected={period === p} onPress={() => setPeriod(p)} />
        ))}
      </ChipRow>
      {period === 'custom' ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <DateField label="From" value={custom.start} onChange={(d) => setCustom((r) => ({ ...r, start: d }))} error={customInvalid ? 'Start must be before end' : null} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label="To" value={custom.end} onChange={(d) => setCustom((r) => ({ ...r, end: d }))} />
          </View>
        </View>
      ) : (
        <Text variant="caption" tone="muted">
          {formatDate(range.start)} – {formatDate(range.end)}
        </Text>
      )}

      <View style={styles.kpis}>
        <Kpi label="Income" value={formatMoney(stats.t.income, c, { hidden, compact: true })} color={colors.positive} />
        <Kpi label="Expenses" value={formatMoney(stats.t.expenses, c, { hidden, compact: true })} color={colors.error} />
        <Kpi label="Net" value={formatMoney(stats.t.net, c, { hidden, compact: true, signed: true })} color={stats.t.net >= 0 ? colors.positive : colors.error} />
      </View>

      {!hasData || customInvalid ? (
        <EmptyState
          title="Not enough data yet"
          message="Add a few transactions in this period to see trends, category breakdowns and comparisons."
          actionLabel="Add transaction"
          onAction={() => router.push('/transaction/add')}
        />
      ) : (
        <>
          <Card>
            <Section title="Category breakdown">
              {stats.cats.length ? (
                <DonutChart
                  slices={stats.cats.map((x, i) => ({
                    key: x.categoryId,
                    label: data.categoryById.get(x.categoryId)?.name ?? 'Other',
                    value: x.amount,
                    color: data.categoryById.get(x.categoryId)?.color ?? colors.chart[i % colors.chart.length],
                  }))}
                  currency={c}
                  centerLabel="Expenses"
                  hidden={hidden}
                />
              ) : (
                <Text tone="muted">No expenses in this period.</Text>
              )}
              {topCat ? (
                <Text variant="caption" tone="muted">
                  Highest spending: <Text variant="caption" weight="700">{topCat.name}</Text> — {Math.round(top.share * 100)}% of expenses
                </Text>
              ) : null}
            </Section>
          </Card>
          <Card>
            <Section title={stats.daily.length > 31 || period === 'year' ? 'Spending trend' : 'Daily spending'}>
              <LineChart points={stats.daily} currency={c} hidden={hidden} />
            </Section>
          </Card>
        </>
      )}

      <Card>
        <Section title="Monthly comparison">
          <BarChart
            groups={stats.months.map((m) => ({
              key: m.month,
              label: shortMonth(m.month),
              values: [
                { name: 'Income', value: m.income, color: colors.positive },
                { name: 'Expenses', value: m.expenses, color: colors.primary },
              ],
            }))}
            currency={c}
            hidden={hidden}
          />
          <View style={styles.legend}>
            <Legend color={colors.positive} label="Income" />
            <Legend color={colors.primary} label="Expenses" />
          </View>
          <Text variant="caption" tone="muted">
            {stats.cmp.percent == null
              ? 'No expenses last month to compare with.'
              : `This month you've spent ${Math.abs(Math.round(stats.cmp.percent))}% ${stats.cmp.diff >= 0 ? 'more' : 'less'} than last month (${formatMoney(Math.abs(stats.cmp.diff), c, { hidden })}).`}
          </Text>
        </Section>
      </Card>

      <Card>
        <Section title="Savings progress">
          {savings ? (
            <>
              <Text>
                {formatMoney(savings.saved, c, { hidden })} saved of {formatMoney(data.settings!.savingsGoalMinor!, c, { hidden })} this month
              </Text>
              <ProgressBar ratio={savings.ratio} color={colors.positive} />
            </>
          ) : (
            <Button title="Set a savings goal" variant="secondary" size="sm" onPress={() => router.push('/settings/financial-overview')} />
          )}
        </Section>
      </Card>
    </Screen>
  );
}

function Kpi({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <Card style={{ flex: 1, padding: spacing.md }}>
      <Text variant="small" tone="muted">
        {label}
      </Text>
      <Text weight="800" style={{ color }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Text variant="caption">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: 'row', gap: spacing.sm },
  legend: { flexDirection: 'row', gap: spacing.lg },
});
