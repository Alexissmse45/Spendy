import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Chip, ChipRow, Divider, Segmented } from '@/components/common/Controls';
import { Banner } from '@/components/common/Feedback';
import { FieldLabel, TextField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { PinPad } from '@/components/security/LockScreen';
import { useData } from '@/contexts/DataContext';
import { useLock } from '@/contexts/LockContext';
import { availableBalance, startingBalanceFromCurrent } from '@/features/finance/calculations';
import { useFinanceSummary } from '@/hooks/useFinance';
import { toAppError } from '@/utils/errors';
import { formatMoney, minorToInput, sanitizeAmountInput } from '@/utils/money';
import { validateOptionalAmount } from '@/validation/forms';

const CURRENCIES = ['PHP', 'USD', 'EUR', 'JPY', 'SGD', 'AUD', 'GBP', 'HKD'];

export default function FinancialOverview() {
  const data = useData();
  const lock = useLock();
  const summary = useFinanceSummary();
  const s = data.settings;
  const mustUnlock = !!s?.privacySettings?.protectFinancialOverview && lock.config.pinEnabled;
  const [unlocked, setUnlocked] = useState(!mustUnlock);
  const [mode, setMode] = useState<'starting' | 'current'>('starting');
  const [salary, setSalary] = useState(minorToInput(s?.monthlySalaryMinor));
  const [extra, setExtra] = useState(minorToInput(s?.additionalIncomeMinor));
  const [balance, setBalance] = useState(minorToInput(s?.startingBalanceMinor));
  const [savings, setSavings] = useState(minorToInput(s?.savingsGoalMinor));
  const [budget, setBudget] = useState(minorToInput(s?.monthlyBudgetMinor));
  const [currency, setCurrency] = useState(s?.currency ?? 'PHP');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const current = useMemo(() => availableBalance(s?.startingBalanceMinor ?? null, data.transactions), [s?.startingBalanceMinor, data.transactions]);

  if (!unlocked) {
    return (
      <Screen title="Financial overview" back scroll={false} contentStyle={{ justifyContent: 'center', alignItems: 'center' }}>
        <PinPad scopeKey={data.scopeKey} biometrics={lock.config.biometricsEnabled} title="Confirm it's you" onSuccess={() => setUnlocked(true)} />
      </Screen>
    );
  }

  const save = async () => {
    const r = {
      salary: validateOptionalAmount(salary),
      extra: validateOptionalAmount(extra),
      balance: validateOptionalAmount(balance, { allowZero: true, allowNegative: true }),
      savings: validateOptionalAmount(savings),
      budget: validateOptionalAmount(budget),
    };
    const errs = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.error]));
    if (Object.values(errs).some(Boolean)) return setErrors(errs);
    setErrors({});
    setSaving(true);
    setMessage(null);
    try {
      const startingBalanceMinor = r.balance.minor == null ? null : mode === 'current' ? startingBalanceFromCurrent(r.balance.minor, data.transactions) : r.balance.minor;
      await data.saveFinancialSettings({
        monthlySalaryMinor: r.salary.minor,
        additionalIncomeMinor: r.extra.minor,
        startingBalanceMinor,
        savingsGoalMinor: r.savings.minor,
        monthlyBudgetMinor: r.budget.minor,
        currency,
      });
      if (mode === 'current') {
        setBalance(minorToInput(startingBalanceMinor));
        setMode('starting');
      }
      setMessage({ tone: 'success', text: 'Saved. Your dashboard has been updated.' });
    } catch (e) {
      setMessage({ tone: 'error', text: toAppError(e).userMessage });
    } finally {
      setSaving(false);
    }
  };

  const plain = (v: string, set: (s: string) => void) => (t: string) => set(sanitizeAmountInput(t));

  return (
    <Screen title="Financial overview" back edges={['top', 'bottom']} footer={<Button title="Save" loading={saving} onPress={save} />}>
      {message ? <Banner tone={message.tone} message={message.text} /> : null}
      {data.isGuest ? <Banner tone="info" message="Guest mode shows demo values only. Salary details are never shown or stored for guests." /> : null}
      <Card style={{ gap: 6 }}>
        <Row label="Available balance" value={formatMoney(current.amount, data.currency)} />
        <Divider />
        <Row label="Income this month" value={formatMoney(summary.monthTotals.income, data.currency)} />
        <Divider />
        <Row label="Expenses this month" value={formatMoney(summary.monthTotals.expenses, data.currency)} />
        <Divider />
        <Row label={`Projected (${summary.projectionDays} days)`} value={formatMoney(summary.projected, data.currency)} />
        <Divider />
        <Row label="Remaining budget" value={summary.remainingBudget != null ? formatMoney(summary.remainingBudget, data.currency) : 'No budget set'} />
      </Card>
      <Text variant="caption" tone="muted">
        Everything below is optional. Spendy never invents numbers you haven’t entered. Available balance = starting balance + recorded income − recorded expenses.
      </Text>

      <Card style={{ gap: 12 }}>
        <Text variant="subtitle">Balance</Text>
        <Segmented
          value={mode}
          onChange={(m) => {
            setMode(m);
            setBalance(m === 'current' ? minorToInput(current.amount) : minorToInput(s?.startingBalanceMinor));
          }}
          options={[
            { value: 'starting', label: 'Starting balance' },
            { value: 'current', label: 'Current balance' },
          ]}
        />
        <TextField
          label={mode === 'starting' ? 'Starting balance (before recorded transactions)' : 'What you have right now'}
          optional
          keyboardType="numbers-and-punctuation"
          value={balance}
          onChangeText={(t) => setBalance(t.startsWith('-') ? '-' + sanitizeAmountInput(t.slice(1)) : sanitizeAmountInput(t))}
          placeholder="0.00"
          error={errors.balance}
        />
      </Card>
      {!data.isGuest ? (
        <Card style={{ gap: 12 }}>
          <Text variant="subtitle">Income (private)</Text>
          <TextField label="Monthly salary" optional keyboardType="decimal-pad" value={salary} onChangeText={plain(salary, setSalary)} placeholder="Not set" error={errors.salary} />
          <TextField label="Additional monthly income" optional keyboardType="decimal-pad" value={extra} onChangeText={plain(extra, setExtra)} placeholder="Not set" error={errors.extra} />
          <Text variant="caption" tone="muted">
            Used only for your own reference. It is not added to your balance — record actual income as transactions.
          </Text>
        </Card>
      ) : null}
      <Card style={{ gap: 12 }}>
        <Text variant="subtitle">Goals</Text>
        <TextField label="Monthly savings target" optional keyboardType="decimal-pad" value={savings} onChangeText={plain(savings, setSavings)} placeholder="Not set" error={errors.savings} />
        <TextField
          label="Monthly budget (fallback if no overall budget)"
          optional
          keyboardType="decimal-pad"
          value={budget}
          onChangeText={plain(budget, setBudget)}
          placeholder="Not set"
          error={errors.budget}
        />
      </Card>
      <View>
        <FieldLabel label="Default currency" />
        <ChipRow>
          {CURRENCIES.map((cur) => (
            <Chip key={cur} label={cur} selected={currency === cur} onPress={() => setCurrency(cur)} />
          ))}
        </ChipRow>
        <Text variant="caption" tone="muted" style={{ marginTop: 6 }}>
          Applies to new records. Existing records keep the currency they were saved in; totals assume a single currency.
        </Text>
      </View>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text tone="muted">{label}</Text>
      <Text weight="700">{value}</Text>
    </View>
  );
}
