import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Chip, ChipRow } from '@/components/common/Controls';
import { Banner } from '@/components/common/Feedback';
import { AmountField, FieldLabel, SwitchRow, TextField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { DEFAULT_ALERT_THRESHOLDS } from '@/constants/defaults';
import { useData } from '@/contexts/DataContext';
import { enableNotifications } from '@/services/notifications/notifications';
import { spacing } from '@/theme/colors';
import { toAppError } from '@/utils/errors';
import { minorToInput } from '@/utils/money';
import { validateAmount, validateThresholds } from '@/validation/forms';

export default function BudgetForm() {
  const params = useLocalSearchParams<{ id?: string; overall?: string }>();
  const router = useRouter();
  const data = useData();
  const existing = params.id ? data.budgets.find((b) => b.id === params.id) : undefined;
  const [categoryId, setCategoryId] = useState<string | null>(existing ? existing.categoryId : params.overall ? null : 'exp_food');
  const [amount, setAmount] = useState(minorToInput(existing?.amountMinor));
  const [alerts, setAlerts] = useState(existing ? existing.alertThresholds.length > 0 : true);
  const [thresholds, setThresholds] = useState((existing?.alertThresholds.length ? existing.alertThresholds : DEFAULT_ALERT_THRESHOLDS).join(', '));
  const [errors, setErrors] = useState<{ amount?: string; thresholds?: string }>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const save = async () => {
    const a = validateAmount(amount);
    const t = alerts ? validateThresholds(thresholds) : { value: [] as number[] };
    if (a.error || t.error) {
      setErrors({ amount: a.error, thresholds: t.error });
      return;
    }
    setErrors({});
    setSaving(true);
    setFormError(null);
    try {
      await data.saveBudget({ id: existing?.id, categoryId, amountMinor: a.minor!, alertThresholds: t.value! });
      if (alerts && data.db) enableNotifications(data.db).catch(() => undefined);
      router.back();
    } catch (e) {
      setFormError(toAppError(e).userMessage);
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    Alert.alert('Delete budget?', 'Your transactions are not affected.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await data.deleteBudget(existing!.id);
            router.back();
          } catch (e) {
            Alert.alert('Not deleted', toAppError(e).userMessage);
          }
        },
      },
    ]);

  const expenseCats = data.categories.filter((c) => c.type === 'expense');
  return (
    <Screen
      title={existing ? 'Edit budget' : 'New budget'}
      back
      edges={['top', 'bottom']}
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {existing ? <Button title="Delete" variant="outline" onPress={remove} style={{ flex: 1 }} /> : null}
          <Button title="Save budget" icon="checkmark" loading={saving} onPress={save} style={{ flex: 2 }} />
        </View>
      }
    >
      {formError ? <Banner tone="error" message={formError} /> : null}
      <View>
        <FieldLabel label="Applies to" />
        <ChipRow>
          <Chip label="Overall (all expenses)" icon="wallet" selected={categoryId == null} onPress={() => setCategoryId(null)} />
          {expenseCats.map((c) => (
            <Chip key={c.id} label={c.name} icon={c.icon} color={c.color} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
          ))}
        </ChipRow>
      </View>
      <AmountField label="Monthly limit" value={amount} onChange={setAmount} error={errors.amount} currency={data.currency} big />
      <Text variant="caption" tone="muted">
        A budget is a spending limit — it is not money you have. Your available balance is tracked separately.
      </Text>
      <SwitchRow label="Spending alerts" description="Notify me when I reach these percentages of the limit." value={alerts} onChange={setAlerts} />
      {alerts ? (
        <TextField label="Alert thresholds (%)" value={thresholds} onChangeText={setThresholds} keyboardType="numbers-and-punctuation" placeholder="50, 75, 90, 100" error={errors.thresholds} />
      ) : null}
    </Screen>
  );
}
