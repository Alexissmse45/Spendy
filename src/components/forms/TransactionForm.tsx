import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Segmented } from '@/components/common/Controls';
import { Banner, SuccessOverlay } from '@/components/common/Feedback';
import { AmountField, DateField, TextField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { CategoryPicker, PaymentMethodPicker } from '@/components/forms/Pickers';
import { ReceiptPicker } from '@/components/forms/ReceiptPicker';
import { useData } from '@/contexts/DataContext';
import type { Transaction, TransactionType } from '@/types/models';
import { today } from '@/utils/dates';
import { toAppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { minorToInput } from '@/utils/money';
import { validateTransaction, type FieldErrors } from '@/validation/forms';

type Field = 'type' | 'amount' | 'categoryId' | 'transactionDate' | 'description';

/** Shared add/edit form. Save is idempotent: the record id is fixed when the form opens. */
export function TransactionForm({ existing, initialType = 'expense' }: { existing?: Transaction; initialType?: TransactionType }) {
  const router = useRouter();
  const data = useData();
  const idRef = useRef(existing?.id ?? newId());
  const submitting = useRef(false);
  const [type, setType] = useState<TransactionType>(existing?.type ?? initialType);
  const [amount, setAmount] = useState(minorToInput(existing?.amountMinor));
  const [categoryId, setCategoryId] = useState<string | null>(existing?.categoryId ?? null);
  const [date, setDate] = useState<string | null>(existing?.transactionDate ?? today());
  const [description, setDescription] = useState(existing?.description ?? '');
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(existing?.paymentMethodId ?? 'pm_cash');
  const [receipt, setReceipt] = useState<string | null>(existing?.receiptLocalUri ?? existing?.receiptURL ?? null);
  const [receiptChanged, setReceiptChanged] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const save = async () => {
    if (submitting.current) return; // duplicate-tap guard
    const v = validateTransaction({ type, amount, categoryId, transactionDate: date, description, paymentMethodId });
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setFormError(null);
    submitting.current = true;
    setSaving(true);
    try {
      const receiptPatch = receiptChanged ? (receipt ? { localUri: receipt } : null) : undefined;
      if (existing) {
        await data.updateTransaction(existing.id, { ...v.value, ...(receiptPatch !== undefined ? { receipt: receiptPatch } : {}) });
      } else {
        await data.createTransaction(idRef.current, { ...v.value, receipt: receipt ? { localUri: receipt } : null });
      }
      setSuccess(true);
    } catch (e) {
      setFormError(toAppError(e).userMessage);
      submitting.current = false;
    } finally {
      setSaving(false);
    }
  };

  const confirmDiscard = () => {
    const dirty = !existing && (amount || description || receipt);
    if (!dirty) return router.back();
    Alert.alert('Discard this transaction?', 'Your input will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  return (
    <Screen
      title={existing ? 'Edit transaction' : 'Add transaction'}
      back
      edges={['top', 'bottom']}
      right={!existing ? <Button title="Cancel" variant="ghost" size="sm" onPress={confirmDiscard} /> : undefined}
      footer={<Button title={existing ? 'Save changes' : 'Save transaction'} icon="checkmark" loading={saving} onPress={save} testID="save-transaction" />}
    >
      {formError ? <Banner tone="error" message={formError} actionLabel="Retry" onAction={save} /> : null}
      <Segmented
        value={type}
        onChange={(t) => {
          setType(t);
          if (categoryId && data.categoryById.get(categoryId)?.type !== t) setCategoryId(null);
        }}
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
        ]}
      />
      <AmountField big value={amount} onChange={setAmount} error={errors.amount} currency={data.currency} />
      <CategoryPicker categories={data.categories} type={type} value={categoryId} onChange={setCategoryId} error={errors.categoryId} />
      <DateField label="Date" value={date} onChange={setDate} error={errors.transactionDate} />
      <TextField label="Description" optional placeholder="e.g. Lunch with friends" value={description} onChangeText={setDescription} maxLength={200} error={errors.description} />
      <PaymentMethodPicker methods={data.paymentMethods} value={paymentMethodId} onChange={setPaymentMethodId} />
      <View>
        <ReceiptPicker
          uri={receipt}
          status={receiptChanged ? (receipt ? 'local' : 'none') : (existing?.receiptStatus ?? 'none')}
          scopeKey={data.scopeKey}
          isGuest={data.isGuest}
          onPicked={(uri) => {
            setReceipt(uri);
            setReceiptChanged(true);
          }}
          onRemove={() => {
            setReceipt(null);
            setReceiptChanged(true);
          }}
          onRetry={existing ? () => data.retryUploads() : undefined}
        />
      </View>
      <SuccessOverlay visible={success} message={existing ? 'Changes saved' : 'Transaction saved'} onDone={() => router.back()} />
    </Screen>
  );
}
