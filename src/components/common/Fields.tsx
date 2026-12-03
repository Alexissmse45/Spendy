import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDate, parseISODate, toISODate, type ISODate } from '@/utils/dates';
import { currencySymbol, sanitizeAmountInput } from '@/utils/money';
import { Button } from './Button';
import { Text } from './Text';

export function FieldLabel({ label, optional }: { label: string; optional?: boolean }) {
  return (
    <Text variant="caption" tone="muted" weight="600" style={{ marginBottom: 6 }}>
      {label}
      {optional ? ' (optional)' : ''}
    </Text>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.errorRow} accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle" size={14} color="#D9534F" />
      <Text variant="caption" tone="error">
        {message}
      </Text>
    </View>
  );
}

interface TextFieldProps extends TextInputProps {
  label?: string;
  optional?: boolean;
  error?: string | null;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function TextField({ label, optional, error, icon, style, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View>
      {label ? <FieldLabel label={label} optional={optional} /> : null}
      <View
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: error ? colors.error : focused ? colors.primary : colors.border },
          rest.multiline && { minHeight: 88, alignItems: 'flex-start', paddingTop: 12 },
        ]}
      >
        {icon ? <Ionicons name={icon} size={18} color={colors.textMuted} /> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.textInput, { color: colors.text }, rest.multiline && { textAlignVertical: 'top' }, style]}
          {...rest}
        />
      </View>
      <FieldError message={error} />
    </View>
  );
}

export function AmountField({
  value,
  onChange,
  error,
  currency,
  label = 'Amount',
  big,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  currency: string;
  label?: string;
  big?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <FieldLabel label={label} />
      <View style={[styles.amountBox, { backgroundColor: colors.surface, borderColor: error ? colors.error : colors.border }, big && { paddingVertical: spacing.lg }]}>
        <Text variant={big ? 'display' : 'title'} tone="muted">
          {currencySymbol(currency)}
        </Text>
        <TextInput
          value={value}
          onChangeText={(t) => onChange(sanitizeAmountInput(t))}
          keyboardType="decimal-pad"
          inputMode="decimal"
          placeholder="0.00"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          style={[styles.amountInput, { color: colors.text, fontSize: big ? 36 : 24 }]}
        />
      </View>
      <FieldError message={error} />
    </View>
  );
}

export function DateField({ label, value, onChange, error, optional, minimumDate }: { label: string; value: ISODate | null; onChange: (d: ISODate) => void; error?: string | null; optional?: boolean; minimumDate?: ISODate }) {
  const { colors, scheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(value ? parseISODate(value) : new Date());
  const onAndroidChange = (e: DateTimePickerEvent, d?: Date) => {
    setOpen(false);
    if (e.type === 'set' && d) onChange(toISODate(d));
  };
  return (
    <View>
      <FieldLabel label={label} optional={optional} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDate(value) : 'not set'}`}
        onPress={() => {
          setDraft(value ? parseISODate(value) : new Date());
          setOpen(true);
        }}
        style={[styles.input, { backgroundColor: colors.surface, borderColor: error ? colors.error : colors.border }]}
      >
        <Ionicons name="calendar-outline" size={18} color={colors.textMuted} />
        <Text style={{ flex: 1 }}>{value ? formatDate(value) : 'Choose a date'}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
      <FieldError message={error} />
      {open && Platform.OS === 'android' ? (
        <DateTimePicker value={draft} mode="date" onChange={onAndroidChange} minimumDate={minimumDate ? parseISODate(minimumDate) : undefined} />
      ) : null}
      {Platform.OS === 'ios' ? (
        <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setOpen(false)}>
            <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]}>
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                themeVariant={scheme}
                accentColor={colors.primary}
                minimumDate={minimumDate ? parseISODate(minimumDate) : undefined}
                onChange={(_, d) => d && setDraft(d)}
              />
              <Button
                title="Done"
                onPress={() => {
                  onChange(toISODate(draft));
                  setOpen(false);
                }}
              />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

export function SwitchRow({ label, description, value, onChange, disabled }: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.switchRow}>
      <View style={{ flex: 1 }}>
        <Text weight="600">{label}</Text>
        {description ? (
          <Text variant="caption" tone="muted">
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor="#fff"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  textInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  amountBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  amountInput: { flex: 1, fontWeight: '700', paddingVertical: 6 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { padding: spacing.lg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, gap: spacing.md, paddingBottom: 40 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: 48 },
});
