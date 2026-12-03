import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { useOptionalData } from '@/contexts/DataContext';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** Small pill: Synced / Pending / Offline / Sync failed / Guest. Tapping opens Sync status. */
export function SyncIndicator() {
  const data = useOptionalData();
  const { colors } = useTheme();
  const router = useRouter();
  if (!data) return null;
  const s = data.sync;
  let label = 'Synced';
  let icon: keyof typeof Ionicons.glyphMap = 'cloud-done-outline';
  let color = colors.positive;
  if (data.isGuest) {
    label = 'Guest · not synced';
    icon = 'person-outline';
    color = colors.textMuted;
  } else if (s.syncing) {
    label = 'Syncing';
    color = colors.primary;
  } else if (!s.online) {
    label = s.pending ? `Offline · ${s.pending} pending` : 'Offline';
    icon = 'cloud-offline-outline';
    color = colors.warning;
  } else if (s.lastError === 'auth') {
    label = 'Sign in to sync';
    icon = 'key-outline';
    color = colors.error;
  } else if (s.failed > 0 || s.lastError === 'failed') {
    label = 'Sync failed';
    icon = 'alert-circle-outline';
    color = colors.error;
  } else if (s.pending > 0) {
    label = `${s.pending} pending`;
    icon = 'cloud-upload-outline';
    color = colors.warning;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Sync status: ${label}`}
      onPress={() => router.push('/settings/sync')}
      style={[styles.pill, { borderColor: color, backgroundColor: `${color}14` }]}
    >
      {s.syncing && !data.isGuest ? <ActivityIndicator size="small" color={color} /> : <Ionicons name={icon} size={14} color={color} />}
      <Text variant="small" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
});
