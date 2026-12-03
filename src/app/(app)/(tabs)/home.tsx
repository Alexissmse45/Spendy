import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradientFallback } from '@/components/dashboard/Gradient';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { BarChart, DonutChart } from '@/components/charts/Charts';
import { AnimatedAmount } from '@/components/common/AnimatedAmount';
import { Card } from '@/components/common/Card';
import { ProgressBar, Section, Segmented } from '@/components/common/Controls';
import { Banner, EmptyState } from '@/components/common/Feedback';
import { Logo, LogoMark } from '@/components/common/Logo';
import { Screen } from '@/components/common/Screen';
import { SyncIndicator } from '@/components/common/SyncIndicator';
import { Text } from '@/components/common/Text';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { useData } from '@/contexts/DataContext';
import { useSession } from '@/contexts/SessionContext';
import { categoryTotals, dailyTotals, monthlyTotals } from '@/features/finance/calculations';
import { STATUS_LABEL } from '@/features/scheduled-expenses/scheduling';
import { useFinanceSummary, useHideBalances } from '@/hooks/useFinance';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { greeting, relativeDayLabel, shortMonth, weekRange } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { toAppError } from '@/utils/errors';

export default function Home() {
  const { colors } = useTheme();
  const router = useRouter();
  const session = useSession();
  const data = useData();
  const summary = useFinanceSummary();
  const hidden = useHideBalances();
  const [chart, setChart] = useState<'category' | 'week' | 'months'>('category');
  const [refreshing, setRefreshing] = useState(false);
  const c = data.currency;

  const donut = useMemo(
    () =>
      categoryTotals(data.transactions, 'expense', summary.month).map((t, i) => ({
        key: t.categoryId,
        label: data.categoryById.get(t.categoryId)?.name ?? 'Other',
        value: t.amount,
        color: data.categoryById.get(t.categoryId)?.color ?? colors.chart[i % colors.chart.length],
      })),
    [data.transactions, data.categoryById, summary.month, colors.chart],
  );
  const week = useMemo(
    () =>
      dailyTotals(data.transactions, weekRange()).map((d) => ({
        key: d.date,
        label: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][(new Date(d.date + 'T00:00:00').getDay() + 6) % 7],
        values: [{ name: 'Spent', value: d.amount, color: colors.primary }],
      })),
    [data.transactions, colors.primary],
  );
  const months = useMemo(
    () =>
      monthlyTotals(data.transactions, 6).map((m) => ({
        key: m.month,
        label: shortMonth(m.month),
        values: [
          { name: 'Income', value: m.income, color: colors.positive },
          { name: 'Expenses', value: m.expenses, color: colors.primary },
        ],
      })),
    [data.transactions, colors.positive, colors.primary],
  );

  const toggleHidden = () => {
    const ps = data.settings?.privacySettings ?? { hideBalances: false, protectFinancialOverview: false };
    data.saveFinancialSettings({ privacySettings: { ...ps, hideBalances: !ps.hideBalances } }).catch(() => undefined);
  };

  const name = data.isGuest ? 'Guest' : (session.user?.displayName?.split(' ')[0] ?? 'there');
  const recent = data.transactions.slice(0, 5);

  return (
    <Screen
      tabBarSpace
      onRefresh={
        data.isGuest
          ? undefined
          : async () => {
              setRefreshing(true);
              await data.syncNow().catch(() => undefined);
              setRefreshing(false);
            }
      }
      refreshing={refreshing}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.brandRow}>
            <LogoMark size={22} color={colors.secondary} />
            <Text weight="800" style={{ color: colors.secondary }}>
              Spendy
            </Text>
          </View>
          <Text variant="title">
            {greeting()}, {name}!
          </Text>
        </View>
        <SyncIndicator />
        <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => router.push('/(tabs)/profile')}>
          {session.user?.photoURL && !data.isGuest ? (
            <Image source={{ uri: session.user.photoURL }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.primaryMuted, alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="person" size={20} color={colors.secondary} />
            </View>
          )}
        </Pressable>
      </View>

      {data.isGuest ? (
        <Banner
          tone="info"
          message="You're exploring with demo data. Changes are temporary and deleted when you leave guest mode."
          actionLabel="Sign in"
          onAction={() => session.exitGuest().catch(() => undefined)}
        />
      ) : null}
      {session.needsReauth ? (
        <Banner
          tone="error"
          message="Your session expired. Your changes are safe on this device — sign in again to sync."
          actionLabel="Sign in"
          onAction={() => session.reauthenticate().then(() => data.syncNow()).catch((e) => toAppError(e))}
        />
      ) : null}
      {data.sync.conflicts.length ? (
        <Banner tone="warning" message={`${data.sync.conflicts.length} change(s) were updated on another device.`} actionLabel="Review" onAction={() => router.push('/settings/sync')} />
      ) : null}

      {/* Balance card */}
      <Animated.View entering={FadeInDown.duration(400)}>
        <LinearGradientFallback style={styles.balance}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.row}>
              <Text variant="caption" style={styles.onCard}>
                Available balance
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show balances' : 'Hide balances'} onPress={toggleHidden} hitSlop={10}>
                <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={18} color="#3A2416" />
              </Pressable>
            </View>
            <AnimatedAmount value={summary.available.amount} currency={c} hidden={hidden} variant="display" style={styles.onCardStrong} adjustsFontSizeToFit numberOfLines={1} />
            {!summary.available.hasStartingBalance ? (
              <Pressable onPress={() => router.push('/settings/financial-overview')} accessibilityRole="link">
                <Text variant="small" style={styles.onCard}>
                  Based on recorded transactions only · Set starting balance ›
                </Text>
              </Pressable>
            ) : (
              <Text variant="small" style={styles.onCard}>
                Projected in {summary.projectionDays} days: {formatMoney(summary.projected, c, { hidden })}
              </Text>
            )}
          </View>
          <Logo size={72} />
        </LinearGradientFallback>
      </Animated.View>

      <View style={styles.stats}>
        <Stat icon="arrow-down" color={colors.positive} label="Income" value={formatMoney(summary.monthTotals.income, c, { hidden, compact: true })} />
        <Stat icon="arrow-up" color={colors.error} label="Expenses" value={formatMoney(summary.monthTotals.expenses, c, { hidden, compact: true })} />
        <Stat
          icon="pie-chart-outline"
          color={colors.primary}
          label={summary.remainingBudget != null ? 'Budget left' : 'Budget'}
          value={summary.remainingBudget != null ? formatMoney(summary.remainingBudget, c, { hidden, compact: true }) : 'Not set'}
          onPress={() => router.push('/(tabs)/budget')}
        />
      </View>

      {/* Quick actions */}
      <View style={styles.quick}>
        <Quick icon="remove-circle-outline" label="Expense" onPress={() => router.push({ pathname: '/transaction/add', params: { type: 'expense' } })} />
        <Quick icon="add-circle-outline" label="Income" onPress={() => router.push({ pathname: '/transaction/add', params: { type: 'income' } })} />
        <Quick icon="wallet-outline" label="Set budget" onPress={() => router.push('/budget/form')} />
        <Quick icon="calendar-outline" label="Upcoming" onPress={() => router.push('/expenses/upcoming')} />
        <Quick icon="document-text-outline" label="Reports" onPress={() => router.push(data.isGuest ? '/(tabs)/analytics' : '/settings/reports')} />
      </View>

      {/* Overview */}
      <Card>
        <Section title="This month">
          <OverviewRow label="Net cash flow" value={formatMoney(summary.monthTotals.net, c, { hidden, signed: true })} tone={summary.monthTotals.net >= 0 ? 'positive' : 'error'} />
          <OverviewRow label={`Upcoming (${summary.projectionDays} days)`} value={formatMoney(summary.upcomingTotal, c, { hidden })} onPress={() => router.push('/expenses/upcoming')} />
          {summary.budgetUsedPct != null ? (
            <View style={{ gap: 6 }}>
              <OverviewRow label="Monthly budget used" value={`${Math.round(summary.budgetUsedPct)}%`} tone={summary.budgetUsedPct > 100 ? 'error' : 'default'} />
              <ProgressBar ratio={summary.budgetUsedPct / 100} color={summary.budgetUsedPct > 100 ? colors.error : summary.budgetUsedPct > 90 ? colors.warning : colors.primary} />
            </View>
          ) : null}
          {summary.savings ? (
            <View style={{ gap: 6 }}>
              <OverviewRow label="Savings goal" value={`${formatMoney(summary.savings.saved, c, { hidden, compact: true })} of ${formatMoney(data.settings?.savingsGoalMinor ?? 0, c, { hidden, compact: true })}`} />
              <ProgressBar ratio={summary.savings.ratio} color={colors.positive} />
            </View>
          ) : (
            <OverviewRow label="Savings goal" value="Set a goal ›" onPress={() => router.push('/settings/financial-overview')} />
          )}
        </Section>
      </Card>

      {/* Charts */}
      <Card>
        <Section title="Spending overview">
          <Segmented
            value={chart}
            onChange={setChart}
            options={[
              { value: 'category', label: 'Categories' },
              { value: 'week', label: 'This week' },
              { value: 'months', label: 'Income vs exp.' },
            ]}
          />
          {chart === 'category' ? (
            donut.length ? (
              <DonutChart slices={donut} currency={c} centerLabel="Total spent" hidden={hidden} />
            ) : (
              <EmptyState icon="pie-chart-outline" title="No expenses this month" message="Add an expense to see where your money goes." />
            )
          ) : chart === 'week' ? (
            <BarChart groups={week} currency={c} hidden={hidden} />
          ) : (
            <BarChart groups={months} currency={c} hidden={hidden} />
          )}
        </Section>
      </Card>

      {/* Upcoming */}
      {summary.upcoming.length ? (
        <Card>
          <Section
            title="Upcoming payments"
            action={
              <Pressable onPress={() => router.push('/expenses/upcoming')} accessibilityRole="link">
                <Text tone="primary" variant="caption" weight="700">
                  See all ›
                </Text>
              </Pressable>
            }
          >
            {summary.upcoming.slice(0, 3).map((u) => (
              <Pressable key={u.id} onPress={() => router.push({ pathname: '/expenses/[id]', params: { id: u.id } })} style={styles.upRow} accessibilityRole="button">
                <Ionicons name="calendar-outline" size={18} color={u.status === 'overdue' ? colors.error : u.status === 'due_soon' ? colors.warning : colors.textMuted} />
                <View style={{ flex: 1 }}>
                  <Text weight="600">{u.title}</Text>
                  <Text variant="caption" tone={u.status === 'overdue' ? 'error' : 'muted'}>
                    {STATUS_LABEL[u.status]} · {relativeDayLabel(u.dueDate)}
                  </Text>
                </View>
                <Text weight="700">{formatMoney(u.amountMinor, u.currency, { hidden })}</Text>
              </Pressable>
            ))}
          </Section>
        </Card>
      ) : null}

      {/* Recent */}
      <Card>
        <Section
          title="Recent transactions"
          action={
            <Pressable onPress={() => router.push('/(tabs)/transactions')} accessibilityRole="link">
              <Text tone="primary" variant="caption" weight="700">
                See all ›
              </Text>
            </Pressable>
          }
        >
          {recent.length ? (
            recent.map((t) => (
              <TransactionRow key={t.id} tx={t} category={data.categoryById.get(t.categoryId)} hidden={hidden} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: t.id } })} />
            ))
          ) : (
            <EmptyState title="No transactions yet" message="Tap + to record your first expense or income." actionLabel="Add transaction" onAction={() => router.push('/transaction/add')} />
          )}
        </Section>
      </Card>
    </Screen>
  );
}

function Stat({ icon, color, label, value, onPress }: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string; value: string; onPress?: () => void }) {
  return (
    <Card style={{ flex: 1, padding: spacing.md, gap: 4 }} onPress={onPress} accessibilityLabel={`${label} ${value}`}>
      <Ionicons name={icon} size={16} color={color} />
      <Text weight="700" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="small" tone="muted">
        {label}
      </Text>
    </Card>
  );
}

function Quick({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7 }]}>
      <View style={[styles.quickIcon, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name={icon} size={22} color={colors.secondary} />
      </View>
      <Text variant="small" align="center" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function OverviewRow({ label, value, tone = 'default', onPress }: { label: string; value: string; tone?: 'default' | 'positive' | 'error'; onPress?: () => void }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={styles.row} accessibilityRole={onPress ? 'button' : undefined}>
      <Text tone="muted">{label}</Text>
      <Text weight="700" tone={tone}>
        {value}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  balance: { borderRadius: radius.xl, padding: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.md, overflow: 'hidden' },
  onCard: { color: '#3A2416' },
  onCardStrong: { color: '#2A1A10' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 28 },
  stats: { flexDirection: 'row', gap: spacing.sm },
  quick: { flexDirection: 'row', justifyContent: 'space-between' },
  quickItem: { alignItems: 'center', gap: 6, width: 64 },
  quickIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  upRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
});
