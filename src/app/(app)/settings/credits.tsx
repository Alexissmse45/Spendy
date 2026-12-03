import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Card } from '@/components/common/Card';
import { Divider, Section } from '@/components/common/Controls';
import { Logo } from '@/components/common/Logo';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { APP_TAGLINE, APP_VERSION, CREDITS } from '@/constants/app';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

export default function Credits() {
  const { colors } = useTheme();
  return (
    <Screen title="Credits" back>
      <Animated.View entering={FadeInDown.duration(400)}>
        <Card style={styles.hero}>
          <Logo size={96} />
          <Text variant="title" style={{ color: colors.secondary }}>
            Spendy
          </Text>
          <Text tone="muted">{APP_TAGLINE}</Text>
          <View style={[styles.handle, { backgroundColor: colors.primaryMuted }]}>
            <Ionicons name="at" size={16} color={colors.secondary} />
            <Text weight="800" style={{ color: colors.secondary }}>
              {CREDITS.handle.replace('@', '')}
            </Text>
          </View>
          <Text variant="caption" tone="muted" align="center">
            Designed & developed by {CREDITS.handle}
            {'\n'}Version {APP_VERSION} · © {CREDITS.year} {CREDITS.handle}
          </Text>
        </Card>
      </Animated.View>

      <Section title="Made by">
        <Card>
          {CREDITS.team.map((m, i) => (
            <View key={m.role}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.row}>
                <Text tone="muted" style={{ flex: 1 }}>
                  {m.role}
                </Text>
                <Text weight="700">{m.who}</Text>
              </View>
            </View>
          ))}
        </Card>
      </Section>

      <Section title="Powered by">
        <Card>
          {CREDITS.services.map((s, i) => (
            <View key={s.name}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.col}>
                <Text weight="700">{s.name}</Text>
                <Text variant="caption" tone="muted">
                  {s.use}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      </Section>

      <Section title="Open-source software">
        <Card>
          {CREDITS.openSource.map((o, i) => (
            <View key={o.name}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.row}>
                <Text style={{ flex: 1 }}>{o.name}</Text>
                <Text variant="caption" tone="muted">
                  {o.license}
                </Text>
              </View>
            </View>
          ))}
        </Card>
        <Text variant="caption" tone="muted">
          Thank you to the maintainers of these projects. Full license texts are available in each package’s repository.
        </Text>
      </Section>

      <Text variant="small" tone="muted" align="center">
        Made with ♥ in the Philippines by {CREDITS.handle}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  handle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 999 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  col: { paddingVertical: spacing.md, gap: 2 },
});
