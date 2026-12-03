import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card } from '@/components/common/Card';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useSession } from '@/contexts/SessionContext';
import { ensureUserProfile } from '@/services/auth/authService';
import { firebaseAuth } from '@/services/firebase/app';
import { darkColors, lightColors, spacing, radius } from '@/theme/colors';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';

const OPTIONS: { value: ThemePreference; label: string; icon: keyof typeof Ionicons.glyphMap; hint: string }[] = [
  { value: 'light', label: 'Light mode', icon: 'sunny-outline', hint: 'Warm cream with white cards' },
  { value: 'dark', label: 'Dark mode', icon: 'moon-outline', hint: 'Deep espresso with golden highlights' },
  { value: 'system', label: 'Follow system', icon: 'phone-portrait-outline', hint: 'Match your device setting' },
];

export default function Appearance() {
  const { preference, setPreference, colors } = useTheme();
  const session = useSession();

  const choose = async (p: ThemePreference) => {
    await setPreference(p); // applies instantly
    if (session.status === 'user') {
      const u = firebaseAuth().currentUser;
      if (u) ensureUserProfile(u, { themePreference: p }).catch(() => undefined); // best effort, offline-safe
    }
  };

  return (
    <Screen title="Appearance" back>
      <Card padded={false}>
        {OPTIONS.map((o, i) => (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: preference === o.value }}
            onPress={() => choose(o.value)}
            style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
          >
            <Ionicons name={o.icon} size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text weight="600">{o.label}</Text>
              <Text variant="caption" tone="muted">
                {o.hint}
              </Text>
            </View>
            <Ionicons name={preference === o.value ? 'radio-button-on' : 'radio-button-off'} size={22} color={preference === o.value ? colors.primary : colors.textMuted} />
          </Pressable>
        ))}
      </Card>
      <View style={styles.previews}>
        {[lightColors, darkColors].map((p, i) => (
          <View key={i} style={[styles.preview, { backgroundColor: p.background, borderColor: p.border }]}>
            <View style={[styles.previewCard, { backgroundColor: p.surface }]}>
              <View style={[styles.bar, { backgroundColor: p.primary, width: '60%' }]} />
              <View style={[styles.bar, { backgroundColor: p.textMuted, width: '80%', opacity: 0.5 }]} />
            </View>
            <Text variant="small" style={{ color: p.text }}>
              {i === 0 ? 'Light' : 'Dark'}
            </Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, minHeight: 64 },
  previews: { flexDirection: 'row', gap: spacing.md },
  preview: { flex: 1, borderRadius: radius.md, borderWidth: 1, padding: spacing.md, gap: spacing.sm, alignItems: 'center' },
  previewCard: { width: '100%', borderRadius: radius.sm, padding: spacing.sm, gap: 6 },
  bar: { height: 8, borderRadius: 4 },
});
