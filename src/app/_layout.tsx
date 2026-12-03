import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoadingView } from '@/components/common/Feedback';
import { SessionProvider, useSession } from '@/contexts/SessionContext';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <SessionProvider>
            <RootNavigator />
          </SessionProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * The root stack is always mounted. Protected groups switch between the
 * signed-out screens `(auth)` and the signed-in/guest app `(app)`; the data
 * providers live in `(app)/_layout.tsx`.
 */
function RootNavigator() {
  const session = useSession();
  const { colors, scheme, ready } = useTheme();
  const signedIn = !!session.scope;

  useEffect(() => {
    if (session.status !== 'loading' && ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [session.status, ready]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Screen name="index" />
      </Stack>
      {session.status === 'loading' ? (
        <View style={StyleSheet.absoluteFill}>
          <LoadingView message="Getting things ready…" />
        </View>
      ) : null}
    </View>
  );
}
