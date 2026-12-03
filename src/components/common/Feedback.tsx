import { Ionicons } from '@expo/vector-icons';
import LottieView from 'lottie-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { Logo } from './Logo';
import { Text } from './Text';

export function LoadingView({ message = 'Loading…' }: { message?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]} accessibilityLiveRegion="polite">
      <Logo size={72} />
      <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.lg }} />
      <Text tone="muted" style={{ marginTop: spacing.sm }}>
        {message}
      </Text>
    </View>
  );
}

export function EmptyState({ title, message, actionLabel, onAction, icon }: { title: string; message: string; actionLabel?: string; onAction?: () => void; icon?: string }) {
  return (
    <Animated.View entering={FadeIn.duration(300)} style={styles.empty}>
      {icon ? <Ionicons name={icon as any} size={44} color="#D99A42" /> : <Logo size={84} />}
      <Text variant="subtitle" align="center">
        {title}
      </Text>
      <Text tone="muted" align="center">
        {message}
      </Text>
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} size="sm" style={{ marginTop: spacing.sm }} /> : null}
    </Animated.View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background, padding: spacing.xl }]}>
      <Ionicons name="cloud-offline-outline" size={48} color={colors.error} />
      <Text variant="subtitle" align="center" style={{ marginTop: spacing.md }}>
        Something needs attention
      </Text>
      <Text tone="muted" align="center" style={{ marginTop: spacing.sm }}>
        {message}
      </Text>
      {onRetry ? <Button title="Try again" icon="refresh" onPress={onRetry} style={{ marginTop: spacing.lg }} /> : null}
    </View>
  );
}

export function Banner({
  tone = 'info',
  message,
  actionLabel,
  onAction,
  icon,
}: {
  tone?: 'info' | 'warning' | 'error' | 'success';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useTheme();
  const color = { info: colors.primary, warning: colors.warning, error: colors.error, success: colors.positive }[tone];
  const defaultIcon = { info: 'information-circle', warning: 'warning', error: 'alert-circle', success: 'checkmark-circle' }[tone] as keyof typeof Ionicons.glyphMap;
  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} style={[styles.banner, { borderColor: color, backgroundColor: `${color}1A` }]} accessibilityRole="alert">
      <Ionicons name={icon ?? defaultIcon} size={20} color={color} />
      <Text variant="caption" style={{ flex: 1 }}>
        {message}
      </Text>
      {actionLabel && onAction ? <Button title={actionLabel} size="sm" variant="ghost" onPress={onAction} /> : null}
    </Animated.View>
  );
}

/** Short Lottie success animation shown after saving. */
export function SuccessOverlay({ visible, message, onDone }: { visible: boolean; message: string; onDone: () => void }) {
  const { colors } = useTheme();
  const done = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!visible) {
      done.current = false;
      return;
    }
    // Safety net: never trap the user if the animation does not report completion.
    const t = setTimeout(() => {
      if (!done.current) {
        done.current = true;
        onDone();
      }
    }, 1600);
    return () => clearTimeout(t);
  }, [visible, onDone]);
  if (!visible) return null;
  return (
    <Modal transparent animationType="fade" visible>
      <View style={[styles.center, { backgroundColor: colors.overlay }]} accessibilityLiveRegion="assertive">
        <Animated.View entering={ZoomIn.springify().damping(14)} style={[styles.success, { backgroundColor: colors.surface }]}>
          {failed ? (
            <Ionicons name="checkmark-circle" size={96} color={colors.positive} />
          ) : (
            <LottieView
              source={require('../../../assets/animations/success.json')}
              autoPlay
              loop={false}
              style={{ width: 120, height: 120 }}
              onAnimationFailure={() => setFailed(true)}
              onAnimationFinish={() => {
                if (!done.current) {
                  done.current = true;
                  setTimeout(onDone, 250);
                }
              }}
            />
          )}
          <Text variant="subtitle" align="center">
            {message}
          </Text>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  success: { padding: spacing.xl, borderRadius: radius.xl, alignItems: 'center', gap: spacing.sm, minWidth: 220 },
});
