import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { ErrorState, LoadingView } from '@/components/common/Feedback';
import { LockScreen } from '@/components/security/LockScreen';
import { scopeKey } from '@/contexts/dataRegistry';
import { DataProvider, useData } from '@/contexts/DataContext';
import { LockProvider, useLock } from '@/contexts/LockContext';
import { useSession } from '@/contexts/SessionContext';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Layout for everything behind sign-in (or guest mode). It owns the per-identity
 * data and lock providers, so switching identity remounts only this subtree.
 */
export default function AppLayout() {
  const session = useSession();
  if (!session.scope) return <LoadingView />;
  const key = scopeKey(session.scope);
  return (
    <DataProvider key={key} scope={session.scope}>
      <LockProvider key={key} scopeKey={key}>
        <DataGate />
      </LockProvider>
    </DataProvider>
  );
}

function DataGate() {
  const { colors } = useTheme();
  const data = useData();
  const lock = useLock();
  const router = useRouter();

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((res) => {
      const url = res.notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) router.push(url as never);
    });
    return () => sub.remove();
  }, [router]);

  if (data.error) return <ErrorState message={data.error} onRetry={data.retry} />;
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="transaction/add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="transaction/[id]" />
        <Stack.Screen name="transaction/edit/[id]" />
        <Stack.Screen name="expenses/upcoming" />
        <Stack.Screen name="expenses/recurring" />
        <Stack.Screen name="expenses/form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="expenses/[id]" />
        <Stack.Screen name="budget/form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="settings" />
      </Stack>
      {!data.ready ? (
        <View style={StyleSheet.absoluteFill}>
          <LoadingView message="Opening your wallet…" />
        </View>
      ) : null}
      {lock.locked ? (
        <View style={StyleSheet.absoluteFill}>
          <LockScreen />
        </View>
      ) : null}
    </View>
  );
}
