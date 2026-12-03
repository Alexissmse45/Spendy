import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/common/Button';
import { Banner } from '@/components/common/Feedback';
import { Logo } from '@/components/common/Logo';
import { Text } from '@/components/common/Text';
import { APP_TAGLINE, CREDITS } from '@/constants/app';
import { useSession } from '@/contexts/SessionContext';
import { isAppleSignInAvailable } from '@/services/auth/authService';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { toAppError } from '@/utils/errors';

export default function Welcome() {
  const { colors, scheme } = useTheme();
  const session = useSession();
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [apple, setApple] = useState(false);

  useEffect(() => {
    isAppleSignInAvailable().then(setApple);
  }, []);

  const run = async (kind: 'google' | 'apple') => {
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'google') await session.signInWithGoogle();
      else await session.signInWithApple();
    } catch (e) {
      const err = toAppError(e);
      if (err.kind !== 'auth_cancelled') setError(err.userMessage);
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={styles.hero}>
        <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: 'center', gap: spacing.md }}>
          <Logo size={140} />
          <Text variant="display" style={{ fontSize: 44, color: colors.secondary }}>
            Spendy
          </Text>
          <Text tone="muted" style={{ fontSize: 16 }}>
            {APP_TAGLINE}
          </Text>
        </Animated.View>
      </View>
      <Animated.View entering={FadeInUp.delay(200).duration(500)} style={styles.actions}>
        {error ? <Banner tone="error" message={error} actionLabel="Retry" onAction={() => run('google')} /> : null}
        {!session.cloudAvailable ? (
          <Banner tone="info" message="Cloud sign-in isn't configured in this build. You can explore Spendy as a guest." />
        ) : null}
        <Button
          title="Continue with Google"
          icon="logo-google"
          loading={busy === 'google'}
          disabled={!session.cloudAvailable || !!busy}
          onPress={() => run('google')}
          testID="google-signin"
        />
        {apple && session.cloudAvailable && Platform.OS === 'ios' ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={26}
            style={{ height: 52 }}
            onPress={() => run('apple')}
          />
        ) : null}
        <Button
          title="Continue as Guest"
          variant="outline"
          icon="person-outline"
          disabled={!!busy}
          onPress={() => session.startGuest()}
          accessibilityHint="Explore with sample data. Nothing is saved after you leave guest mode."
        />
        <View style={styles.note}>
          <Ionicons name="lock-closed-outline" size={14} color={colors.textMuted} />
          <Text variant="small" tone="muted" align="center" style={{ flex: 1 }}>
            Guest mode uses temporary sample data on this device only. Nothing is uploaded or kept after you exit.
          </Text>
        </View>
        <Text variant="small" tone="muted" align="center">
          Made by {CREDITS.handle} · © {CREDITS.year}
        </Text>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  actions: { padding: spacing.lg, gap: spacing.md },
  note: { flexDirection: 'row', gap: 6, alignItems: 'center' },
});
