import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/common/Button';
import { Logo } from '@/components/common/Logo';
import { Text } from '@/components/common/Text';
import { useSession } from '@/contexts/SessionContext';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

const SLIDES = [
  { key: 'track', icon: 'stats-chart', title: 'Track expenses', body: 'Record spending and income in seconds — even with no signal.' },
  { key: 'plan', icon: 'calendar', title: 'Plan ahead', body: 'Schedule bills and recurring payments, and get reminders before they are due.' },
  { key: 'control', icon: 'shield-checkmark', title: 'Stay in control', body: 'Budgets, alerts and a PIN or biometric lock keep you and your data safe.' },
  { key: 'save', icon: 'trending-up', title: 'Save smarter', body: 'See where your money goes and how close you are to your savings goal.' },
] as const;

export default function Onboarding() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const router = useRouter();
  const session = useSession();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList>(null);

  const finish = async () => {
    await session.markOnboardingSeen();
    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={styles.top}>
        <Button title="Skip" variant="ghost" size="sm" onPress={finish} />
      </View>
      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.key}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item, index: i }) => (
          <View style={[styles.slide, { width }]}>
            {i === 0 ? (
              <Logo size={150} />
            ) : (
              <View style={[styles.iconCircle, { backgroundColor: colors.primaryMuted }]}>
                <Ionicons name={item.icon} size={64} color={colors.secondary} />
              </View>
            )}
            <Animated.View entering={FadeInUp.delay(100)} style={{ gap: spacing.sm }}>
              <Text variant="display" align="center">
                {item.title}
              </Text>
              <Text tone="muted" align="center" style={{ fontSize: 16 }}>
                {item.body}
              </Text>
            </Animated.View>
          </View>
        )}
      />
      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View key={s.key} style={[styles.dot, { backgroundColor: i === index ? colors.primary : colors.border, width: i === index ? 22 : 8 }]} />
        ))}
      </View>
      <View style={styles.bottom}>
        <Button
          title={index === SLIDES.length - 1 ? 'Get started' : 'Next'}
          onPress={() => {
            if (index === SLIDES.length - 1) finish();
            else {
              list.current?.scrollToIndex({ index: index + 1 });
              setIndex(index + 1);
            }
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { alignItems: 'flex-end', paddingHorizontal: spacing.lg },
  slide: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.xl },
  iconCircle: { width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: spacing.lg },
  dot: { height: 8, borderRadius: 4 },
  bottom: { padding: spacing.lg },
});
