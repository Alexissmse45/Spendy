import React, { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Chip, ChipRow } from '@/components/common/Controls';
import { Banner } from '@/components/common/Feedback';
import { DateField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { totals } from '@/features/finance/calculations';
import { exportCsv, exportPdf } from '@/services/export/reports';
import { spacing } from '@/theme/colors';
import { addMonths, inRange, monthRange, today, yearRange, type DateRange } from '@/utils/dates';
import { toAppError } from '@/utils/errors';
import { formatMoney } from '@/utils/money';

export default function Reports() {
  const data = useData();
  const [preset, setPreset] = useState<'month' | 'last' | 'year' | 'custom'>('month');
  const [custom, setCustom] = useState<DateRange>({ start: monthRange().start, end: today() });
  const [busy, setBusy] = useState<'csv' | 'pdf' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (data.isGuest) {
    return (
      <Screen title="Export reports" back>
        <Banner tone="info" message="Report export is available after you sign in." />
      </Screen>
    );
  }

  const range = preset === 'month' ? monthRange() : preset === 'last' ? monthRange(addMonths(today(), -1)) : preset === 'year' ? yearRange() : custom;
  const invalid = range.start > range.end;
  const count = data.transactions.filter((t) => inRange(t.transactionDate, range)).length;
  const sum = totals(data.transactions, range);

  const run = async (kind: 'csv' | 'pdf') => {
    setBusy(kind);
    setError(null);
    try {
      const input = { range, transactions: data.transactions, categories: data.categories, paymentMethods: data.paymentMethods, currency: data.currency };
      if (kind === 'csv') await exportCsv(input);
      else await exportPdf(input);
    } catch (e) {
      setError(toAppError(e, 'Export failed. Please try again.').userMessage);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen title="Export reports" back>
      {error ? <Banner tone="error" message={error} /> : null}
      <ChipRow>
        <Chip label="This month" selected={preset === 'month'} onPress={() => setPreset('month')} />
        <Chip label="Last month" selected={preset === 'last'} onPress={() => setPreset('last')} />
        <Chip label="This year" selected={preset === 'year'} onPress={() => setPreset('year')} />
        <Chip label="Custom" selected={preset === 'custom'} onPress={() => setPreset('custom')} />
      </ChipRow>
      {preset === 'custom' ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <DateField label="From" value={custom.start} onChange={(d) => setCustom((r) => ({ ...r, start: d }))} error={invalid ? 'Start must be before end' : null} />
          </View>
          <View style={{ flex: 1 }}>
            <DateField label="To" value={custom.end} onChange={(d) => setCustom((r) => ({ ...r, end: d }))} />
          </View>
        </View>
      ) : null}
      <Card style={{ gap: 6 }}>
        <Text weight="700">
          {range.start} → {range.end}
        </Text>
        <Text tone="muted">{count} transactions</Text>
        <Text>Income {formatMoney(sum.income, data.currency)}</Text>
        <Text>Expenses {formatMoney(sum.expenses, data.currency)}</Text>
        <Text weight="700">Net {formatMoney(sum.net, data.currency, { signed: true })}</Text>
      </Card>
      <Button title="Export CSV" icon="document-outline" loading={busy === 'csv'} disabled={invalid || !count || !!busy} onPress={() => run('csv')} />
      <Button title="Export PDF" variant="secondary" icon="document-text-outline" loading={busy === 'pdf'} disabled={invalid || !count || !!busy} onPress={() => run('pdf')} />
      <Text variant="caption" tone="muted">
        Reports are generated on this device and opened in the share sheet. Spendy doesn’t send them anywhere unless you choose to.
      </Text>
    </Screen>
  );
}
