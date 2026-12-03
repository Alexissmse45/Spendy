import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Divider } from '@/components/common/Controls';
import { TextField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import type { PaymentMethod } from '@/types/models';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { toAppError } from '@/utils/errors';
import { validateName } from '@/validation/forms';

const ICONS = ['cash', 'card', 'card-outline', 'phone-portrait', 'phone-portrait-outline', 'business', 'wallet', 'swap-horizontal', 'globe', 'ellipsis-horizontal'];

export default function PaymentMethods() {
  const { colors } = useTheme();
  const data = useData();
  const [editing, setEditing] = useState<Partial<PaymentMethod> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!editing) return;
    const v = validateName(editing.name ?? '', 'Name', 30);
    if (v.error) return setError(v.error);
    if (data.paymentMethods.some((p) => p.id !== editing.id && p.name.toLowerCase() === v.value!.toLowerCase())) return setError('That payment method already exists.');
    try {
      await data.savePaymentMethod({ id: editing.id, name: v.value!, icon: editing.icon ?? 'wallet' });
      setEditing(null);
    } catch (e) {
      setError(toAppError(e).userMessage);
    }
  };

  return (
    <Screen title="Payment methods" back right={<Button title="New" icon="add" size="sm" onPress={() => { setError(null); setEditing({ icon: 'wallet' }); }} />}>
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        {data.paymentMethods.map((p, i) => (
          <View key={p.id}>
            {i > 0 ? <Divider /> : null}
            <View style={styles.row}>
              <Ionicons name={p.icon as any} size={22} color={colors.primary} />
              <Text style={{ flex: 1 }} weight="600">
                {p.name}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${p.name}`} hitSlop={8} onPress={() => { setError(null); setEditing(p); }}>
                <Ionicons name="create-outline" size={20} color={colors.textMuted} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${p.name}`}
                hitSlop={8}
                onPress={() =>
                  Alert.alert(`Remove "${p.name}"?`, 'Existing transactions keep showing it as a removed method.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => data.deletePaymentMethod(p.id).catch((e) => Alert.alert('Not removed', toAppError(e).userMessage)) },
                  ])
                }
              >
                <Ionicons name="trash-outline" size={20} color={colors.error} />
              </Pressable>
            </View>
          </View>
        ))}
      </Card>
      <Modal visible={!!editing} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setEditing(null)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.background }]}>
            <Text variant="subtitle">{editing?.id ? 'Edit payment method' : 'New payment method'}</Text>
            <TextField label="Name" placeholder="e.g. ShopeePay, BPI Savings" value={editing?.name ?? ''} onChangeText={(t) => setEditing((e) => ({ ...e, name: t }))} maxLength={30} error={error} />
            <View style={styles.grid}>
              {ICONS.map((ic) => (
                <Pressable key={ic} accessibilityRole="button" accessibilityLabel={ic} onPress={() => setEditing((e) => ({ ...e, icon: ic }))} style={[styles.icon, { borderColor: editing?.icon === ic ? colors.primary : colors.border }]}>
                  <Ionicons name={ic as any} size={22} color={colors.primary} />
                </Pressable>
              ))}
            </View>
            <Button title="Save" onPress={save} />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { padding: spacing.lg, gap: spacing.md, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingBottom: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  icon: { width: 48, height: 48, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
