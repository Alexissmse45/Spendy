import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Tabs, useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/common/Text';
import { radius } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  home: ['home', 'home-outline'],
  transactions: ['receipt', 'receipt-outline'],
  budget: ['pie-chart', 'pie-chart-outline'],
  analytics: ['stats-chart', 'stats-chart-outline'],
  profile: ['person', 'person-outline'],
};
const LABELS: Record<string, string> = { home: 'Home', transactions: 'Transactions', budget: 'Budget', analytics: 'Analytics', profile: 'Profile' };

function TabItem({ focused, name, onPress }: { focused: boolean; name: string; onPress: () => void }) {
  const { colors } = useTheme();
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(focused ? 1.12 : 1, { damping: 12 }) }] }), [focused]);
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={LABELS[name]} onPress={onPress} style={styles.item}>
      <Animated.View style={anim}>
        <Ionicons name={ICONS[name][focused ? 0 : 1]} size={22} color={focused ? colors.primary : colors.textMuted} />
      </Animated.View>
      <Text variant="small" style={{ color: focused ? colors.primary : colors.textMuted, fontSize: 10 }} numberOfLines={1}>
        {LABELS[name]}
      </Text>
    </Pressable>
  );
}

function SpendyTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const routes = state.routes.filter((r) => ICONS[r.name]);
  const render = (i: number) => {
    const route = routes[i];
    if (!route) return null;
    const focused = state.routes[state.index]?.key === route.key;
    return (
      <TabItem
        key={route.key}
        name={route.name}
        focused={focused}
        onPress={() => {
          Haptics.selectionAsync().catch(() => undefined);
          if (!focused) navigateToTab(route.key);
        }}
      />
    );
  };
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.tabBar, borderColor: colors.border, paddingBottom: Math.max(insets.bottom, 10), shadowOpacity: scheme === 'dark' ? 0.4 : 0.08 },
      ]}
    >
      {render(0)}
      {render(1)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add transaction"
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
          router.push('/transaction/add');
        }}
        style={({ pressed }) => [styles.fab, { backgroundColor: colors.primary, borderColor: colors.background, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
        testID="fab-add"
      >
        <Ionicons name="add" size={32} color={colors.textOnPrimary} />
      </Pressable>
      {render(2)}
      {render(3)}
      {render(4)}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <SpendyTabBar {...props} />}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="transactions" />
      <Tabs.Screen name="budget" />
      <Tabs.Screen name="analytics" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowRadius: 12,
    elevation: 12,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 48 },
  fab: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', marginTop: -34, borderWidth: 4, elevation: 6, shadowColor: '#754326', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
});
