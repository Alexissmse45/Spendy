import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Divider, IconBadge, Segmented } from '@/components/common/Controls';
import { FieldLabel, TextField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { CATEGORY_COLOR_CHOICES, CATEGORY_ICON_CHOICES } from '@/constants/defaults';
import { useData } from '@/contexts/DataContext';
import type { Category, TransactionType } from '@/types/models';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { toAppError } from '@/utils/errors';
import { validateName } from '@/validation/forms';

export default function Categories() {
  const { colors } = useTheme();
  const data = useData();
  const [type, setType] = useState<TransactionType>('expense');
  const [editing, setEditing] = useState<Partial<Category> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = data.categories.filter((c) => c.type === type);

  const save = async () => {
    if (!editing) return;
    const v = validateName(editing.name ?? '', 'Name', 30);
    if (v.error) return setError(v.error);
    if (data.categories.some((c) => c.type === type && c.id !== editing.id && c.name.toLowerCase() === v.value!.toLowerCase())) return setError('A category with this name already exists.');
    try {
      await data.saveCategory({ id: editing.id, name: v.value!, type, icon: editing.icon ?? 'pricetag', color: editing.color ?? CATEGORY_COLOR_CHOICES[0] });
      setEditing(null);
    } catch (e) {
      setError(toAppError(e).userMessage);
    }
  };

  const remove = (c: Category) =>
    Alert.alert(`Delete "${c.name}"?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => data.deleteCategory(c.id).catch((e) => Alert.alert('Not deleted', toAppError(e).userMessage)) },
    ]);

  return (
    <Screen title="Categories" back right={<Button title="New" icon="add" size="sm" onPress={() => { setError(null); setEditing({ icon: 'pricetag', color: CATEGORY_COLOR_CHOICES[0] }); }} />}>
      <Segmented value={type} onChange={setType} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        {list.map((c, i) => (
          <View key={c.id}>
            {i > 0 ? <Divider /> : null}
            <View style={styles.row}>
              <IconBadge icon={c.icon} color={c.color} size={36} />
              <Text style={{ flex: 1 }} weight="600">
                {c.name}
              </Text>
              {c.isDefault ? <Text variant="small" tone="muted">Default</Text> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${c.name}`} hitSlop={8} onPress={() => { setError(null); setEditing(c); }}>
                <Ionicons name="create-outline" size={20} color={colors.textMuted} />
              </Pressable>
              {!c.isDefault ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${c.name}`} hitSlop={8} onPress={() => remove(c)}>
                  <Ionicons name="trash-outline" size={20} color={colors.error} />
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
      </Card>

      <Modal visible={!!editing} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setEditing(null)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.background }]}>
            <Text variant="subtitle">{editing?.id ? 'Edit category' : `New ${type} category`}</Text>
            <TextField label="Name" value={editing?.name ?? ''} onChangeText={(t) => setEditing((e) => ({ ...e, name: t }))} maxLength={30} error={error} />
            <FieldLabel label="Icon" />
            <View style={styles.grid}>
              {CATEGORY_ICON_CHOICES.map((ic) => (
                <Pressable key={ic} accessibilityRole="button" accessibilityLabel={ic} onPress={() => setEditing((e) => ({ ...e, icon: ic }))} style={[styles.iconChoice, { borderColor: editing?.icon === ic ? colors.primary : 'transparent' }]}>
                  <Ionicons name={ic as any} size={22} color={editing?.color ?? colors.primary} />
                </Pressable>
              ))}
            </View>
            <FieldLabel label="Color" />
            <View style={styles.grid}>
              {CATEGORY_COLOR_CHOICES.map((col) => (
                <Pressable key={col} accessibilityRole="button" accessibilityLabel={`Color ${col}`} onPress={() => setEditing((e) => ({ ...e, color: col }))} style={[styles.swatch, { backgroundColor: col, borderColor: editing?.color === col ? colors.text : 'transparent' }]} />
              ))}
            </View>
            <Button title="Save category" onPress={save} />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { padding: spacing.lg, gap: spacing.sm, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingBottom: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconChoice: { width: 44, height: 44, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3 },
});
