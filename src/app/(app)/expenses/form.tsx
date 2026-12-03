import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Chip, ChipRow } from '@/components/common/Controls';
import { Banner, SuccessOverlay } from '@/components/common/Feedback';
import { AmountField, DateField, FieldError, FieldLabel, SwitchRow, TextField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { CategoryPicker } from '@/components/forms/Pickers';
import { ReceiptPicker } from '@/components/forms/ReceiptPicker';
import { DEFAULT_REMINDER_DAYS, REMINDER_OPTIONS } from '@/constants/defaults';
import { useData } from '@/contexts/DataContext';
import { enableNotifications } from '@/services/notifications/notifications';
import type { Recurrence, RecurrenceFrequency } from '@/types/models';
import { addDays, today } from '@/utils/dates';
import { toAppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { minorToInput } from '@/utils/money';
import { validateScheduled } from '@/validation/forms';

const FREQS: { value: RecurrenceFrequency; label: string }[] = [
  { value: 'none', label: 'One-time' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export default function ScheduledForm() {
  const params = useLocalSearchParams<{ id?: string; recurring?: string }>();
  const router = useRouter();
  const data = useData();
  const existing = params.id ? data.scheduled.find((s) => s.id === params.id) : undefined;
  const idRef = useRef(existing?.id ?? newId());
  const submitting = useRef(false);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [amount, setAmount] = useState(minorToInput(existing?.amountMinor));
  const [categoryId, setCategoryId] = useState<string | null>(existing?.categoryId ?? 'exp_bills');
  const [dueDate, setDueDate] = useState<string | null>(existing?.dueDate ?? addDays(today(), 7));
  const [description, setDescription] = useState(existing?.description ?? '');
  const [freq, setFreq] = useState<RecurrenceFrequency>(existing?.recurrence.frequency ?? (params.recurring ? 'monthly' : 'none'));
  const [interval, setIntervalText] = useState(String(existing?.recurrence.interval ?? 1));
  const [until, setUntil] = useState<string | null>(existing?.recurrence.until ?? null);
  const [remind, setRemind] = useState(existing?.reminderSettings.enabled ?? true);
  const [days, setDays] = useState<number[]>(existing?.reminderSettings.daysBefore ?? DEFAULT_REMINDER_DAYS);
  const [attachment, setAttachment] = useState<string | null>(existing?.attachmentLocalUri ?? existing?.attachmentURL ?? null);
  const [attachmentChanged, setAttachmentChanged] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const save = async () => {
    if (submitting.current) return;
    const recurrence: Recurrence = { frequency: freq, interval: Number(interval) || 0, until: freq === 'none' ? null : until };
    const v = validateScheduled({ title, amount, categoryId, dueDate, description, recurrence });
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setFormError(null);
    submitting.current = true;
    setSaving(true);
    try {
      const reminderSettings = { enabled: remind && days.length > 0, daysBefore: days };
      if (reminderSettings.enabled && data.db) await enableNotifications(data.db);
      const payload = { title: v.value.title, amountMinor: v.value.amountMinor, categoryId: v.value.categoryId, dueDate: v.value.dueDate, description: v.value.description, recurrence, reminderSettings };
      if (existing) {
        await data.updateScheduled(existing.id, { ...payload, ...(attachmentChanged ? { attachment: attachment ? { localUri: attachment } : null } : {}) });
      } else {
        await data.createScheduled(idRef.current, { ...payload, attachment: attachment ? { localUri: attachment } : null });
      }
      setSuccess(true);
    } catch (e) {
      setFormError(toAppError(e).userMessage);
      submitting.current = false;
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title={existing ? 'Edit scheduled payment' : 'Schedule a payment'}
      back
      edges={['top', 'bottom']}
      footer={<Button title="Save" icon="checkmark" loading={saving} onPress={save} />}
    >
      {formError ? <Banner tone="error" message={formError} actionLabel="Retry" onAction={save} /> : null}
      <TextField label="Name" placeholder="e.g. Internet bill, Rent, Netflix" value={title} onChangeText={setTitle} maxLength={80} error={errors.title} />
      <AmountField value={amount} onChange={setAmount} error={errors.amount} currency={data.currency} />
      <CategoryPicker categories={data.categories} type="expense" value={categoryId} onChange={setCategoryId} error={errors.categoryId} />
      <DateField label={freq === 'none' ? 'Due date' : 'First due date'} value={dueDate} onChange={setDueDate} error={errors.dueDate} />
      <View>
        <FieldLabel label="Repeats" />
        <ChipRow>
          {FREQS.map((f) => (
            <Chip key={f.value} label={f.label} selected={freq === f.value} onPress={() => setFreq(f.value)} />
          ))}
        </ChipRow>
        <FieldError message={errors.recurrence} />
      </View>
      {freq !== 'none' ? (
        <>
          <TextField
            label={`Every how many ${freq === 'daily' ? 'days' : freq === 'weekly' ? 'weeks' : freq === 'monthly' ? 'months' : 'years'}?`}
            keyboardType="number-pad"
            value={interval}
            onChangeText={(t) => setIntervalText(t.replace(/\D/g, '').slice(0, 3))}
          />
          <DateField label="Ends on" optional value={until} onChange={setUntil} minimumDate={dueDate ?? undefined} />
          {until ? <Button title="Remove end date" variant="ghost" size="sm" onPress={() => setUntil(null)} /> : null}
        </>
      ) : null}
      <TextField label="Notes" optional multiline value={description} onChangeText={setDescription} maxLength={200} error={errors.description} />
      <SwitchRow label="Reminders" description={data.isGuest ? 'Reminders work in guest mode but end with the session.' : 'Get a notification before this is due.'} value={remind} onChange={setRemind} />
      {remind ? (
        <ChipRow>
          {REMINDER_OPTIONS.map((o) => (
            <Chip key={o.days} label={o.label} selected={days.includes(o.days)} onPress={() => setDays((d) => (d.includes(o.days) ? d.filter((x) => x !== o.days) : [...d, o.days]))} />
          ))}
        </ChipRow>
      ) : null}
      <ReceiptPicker
        label="Attachment (bill or statement)"
        uri={attachment}
        status={attachmentChanged ? (attachment ? 'local' : 'none') : (existing?.attachmentStatus ?? 'none')}
        scopeKey={data.scopeKey}
        isGuest={data.isGuest}
        onPicked={(u) => {
          setAttachment(u);
          setAttachmentChanged(true);
        }}
        onRemove={() => {
          setAttachment(null);
          setAttachmentChanged(true);
        }}
      />
      <Text variant="caption" tone="muted">
        Scheduled payments don’t reduce your available balance until you mark them as paid.
      </Text>
      <SuccessOverlay visible={success} message="Payment scheduled" onDone={() => router.back()} />
    </Screen>
  );
}
