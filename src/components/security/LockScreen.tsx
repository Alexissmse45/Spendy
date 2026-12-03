import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo } from '@/components/common/Logo';
import { Text } from '@/components/common/Text';
import { useLock } from '@/contexts/LockContext';
import { useSession } from '@/contexts/SessionContext';
import { useOptionalData } from '@/contexts/DataContext';
import { authenticateBiometric, verifyPin } from '@/services/security/appLock';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';

/** PIN pad + biometrics. Used for the app lock and the protected Financial Overview. */
export function PinPad({ scopeKey, onSuccess, biometrics, title = 'Enter your PIN' }: { scopeKey: string; onSuccess: () => void; biometrics: boolean; title?: string }) {
  const { colors } = useTheme();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  const tryBiometric = useCallback(async () => {
    if (await authenticateBiometric()) onSuccess();
  }, [onSuccess]);

  useEffect(() => {
    if (biometrics) tryBiometric();
  }, [biometrics, tryBiometric]);

  const submit = async (value: string) => {
    const res = await verifyPin(scopeKey, value);
    if (res.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      onSuccess();
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    shake.set(withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 50 }), withTiming(-6, { duration: 50 }), withTiming(0, { duration: 50 })));
    setPin('');
    setMessage(res.lockedForMs > 0 ? `Too many attempts. Try again in ${Math.ceil(res.lockedForMs / 1000)} seconds.` : `Incorrect PIN. ${res.remaining} attempts left.`);
  };

  const press = (d: string) => {
    if (pin.length >= 6) return;
    const next = pin + d;
    setPin(next);
    setMessage(null);
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];
  return (
    <View style={styles.pad}>
      <Text variant="subtitle" align="center">
        {title}
      </Text>
      <Animated.View style={[styles.dots, shakeStyle]} accessibilityLabel={`${pin.length} digits entered`}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={[styles.dot, { borderColor: colors.primary, backgroundColor: i < pin.length ? colors.primary : 'transparent' }]} />
        ))}
      </Animated.View>
      <Text variant="caption" tone="error" align="center" style={{ minHeight: 18 }}>
        {message ?? ''}
      </Text>
      <View style={styles.grid}>
        {keys.map((k) => {
          if (k === 'bio')
            return biometrics ? (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel="Use biometrics" onPress={tryBiometric} style={styles.key}>
                <Ionicons name="finger-print" size={28} color={colors.primary} />
              </Pressable>
            ) : (
              <View key={k} style={styles.key} />
            );
          if (k === 'del')
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel="Delete digit" onPress={() => setPin((p) => p.slice(0, -1))} style={styles.key}>
                <Ionicons name="backspace-outline" size={26} color={colors.text} />
              </Pressable>
            );
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityLabel={k} onPress={() => press(k)} style={[styles.key, { backgroundColor: colors.surface }]}>
              <Text variant="title">{k}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" disabled={pin.length < 4} onPress={() => submit(pin)} style={[styles.unlock, { backgroundColor: colors.primary, opacity: pin.length < 4 ? 0.4 : 1 }]}>
        <Text weight="700" tone="onPrimary">
          Unlock
        </Text>
      </Pressable>
    </View>
  );
}

export function LockScreen() {
  const { colors } = useTheme();
  const lock = useLock();
  const session = useSession();
  const data = useOptionalData();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Logo size={72} />
      <Text variant="caption" tone="muted">
        Spendy is locked
      </Text>
      <PinPad scopeKey={data?.scopeKey ?? 'guest'} biometrics={lock.config.biometricsEnabled} onSuccess={lock.unlock} />
      {session.status === 'user' ? (
        <Pressable accessibilityRole="button" onPress={() => session.signOut()}>
          <Text variant="caption" tone="primary">
            Forgot PIN? Sign out (data stays safe in the cloud)
          </Text>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  pad: { alignItems: 'center', gap: spacing.md, width: '100%', maxWidth: 320 },
  dots: { flexDirection: 'row', gap: 12 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, width: 270 },
  key: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  unlock: { minHeight: 48, borderRadius: 24, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
