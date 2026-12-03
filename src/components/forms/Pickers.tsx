import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Chip, ChipRow, IconBadge } from '@/components/common/Controls';
import { FieldError, FieldLabel } from '@/components/common/Fields';
import { Text } from '@/components/common/Text';
import type { Category, PaymentMethod, TransactionType } from '@/types/models';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

export function CategoryPicker({
  categories,
  type,
  value,
  onChange,
  error,
}: {
  categories: Category[];
  type: TransactionType;
  value: string | null;
  onChange: (id: string) => void;
  error?: string | null;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const list = categories.filter((c) => c.type === type && c.deletedAt == null);
  const selected = list.find((c) => c.id === value);
  return (
    <View>
      <FieldLabel label="Category" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Category: ${selected?.name ?? 'not selected'}`}
        onPress={() => setOpen(true)}
        style={[styles.field, { backgroundColor: colors.surface, borderColor: error ? colors.error : colors.border }]}
      >
        {selected ? <IconBadge icon={selected.icon} color={selected.color} size={32} /> : <Ionicons name="grid-outline" size={18} color={colors.textMuted} />}
        <Text style={{ flex: 1 }} tone={selected ? 'default' : 'muted'}>
          {selected?.name ?? 'Choose a category'}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
      <FieldError message={error} />
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.background }]}>
            <View style={styles.sheetHeader}>
              <Text variant="subtitle">Choose a category</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setOpen(false);
                  router.push('/settings/categories');
                }}
              >
                <Text tone="primary" weight="700">
                  Manage
                </Text>
              </Pressable>
            </View>
            <FlatList
              data={list}
              numColumns={3}
              keyExtractor={(c) => c.id}
              columnWrapperStyle={{ gap: spacing.sm }}
              contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.xl }}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: item.id === value }}
                  accessibilityLabel={item.name}
                  onPress={() => {
                    onChange(item.id);
                    setOpen(false);
                  }}
                  style={[styles.tile, { backgroundColor: colors.surface, borderColor: item.id === value ? colors.primary : colors.border }]}
                >
                  <IconBadge icon={item.icon} color={item.color} />
                  <Text variant="small" align="center" numberOfLines={2}>
                    {item.name}
                  </Text>
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function PaymentMethodPicker({ methods, value, onChange }: { methods: PaymentMethod[]; value: string | null; onChange: (id: string | null) => void }) {
  return (
    <View>
      <FieldLabel label="Payment method" optional />
      <ChipRow>
        {methods
          .filter((m) => m.deletedAt == null)
          .map((m) => (
            <Chip key={m.id} label={m.name} icon={m.icon} selected={value === m.id} onPress={() => onChange(value === m.id ? null : m.id)} />
          ))}
      </ChipRow>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 52, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '80%', borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  tile: { flex: 1, maxWidth: '32%', alignItems: 'center', gap: 6, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, minHeight: 96, justifyContent: 'center' },
});
