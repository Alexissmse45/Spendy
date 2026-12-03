import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Divider, ListRow } from '@/components/common/Controls';
import { Banner } from '@/components/common/Feedback';
import { Screen } from '@/components/common/Screen';
import { SyncIndicator } from '@/components/common/SyncIndicator';
import { Text } from '@/components/common/Text';
import { APP_VERSION, CREDITS } from '@/constants/app';
import { pendingChangesFor } from '@/contexts/dataRegistry';
import { useData } from '@/contexts/DataContext';
import { useSession } from '@/contexts/SessionContext';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { toAppError } from '@/utils/errors';

export default function Profile() {
  const { colors } = useTheme();
  const router = useRouter();
  const session = useSession();
  const data = useData();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    const pending = session.scope ? await pendingChangesFor(session.scope) : 0;
    Alert.alert(
      'Sign out?',
      pending
        ? `${pending} change(s) haven't synced yet and will be lost if you sign out now. Connect to the internet and sync first.`
        : 'Your data stays in your account. For your security, it will be removed from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        ...(pending ? [{ text: 'Sync now', onPress: () => data.syncNow() }] : []),
        {
          text: 'Sign out',
          style: 'destructive' as const,
          onPress: async () => {
            setBusy(true);
            try {
              await session.signOut();
            } catch (e) {
              Alert.alert('Sign-out problem', toAppError(e).userMessage);
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const exitGuest = () =>
    Alert.alert('Leave guest mode?', 'All demo data and anything you added will be deleted from this device.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave & delete', style: 'destructive', onPress: () => session.exitGuest() },
    ]);

  return (
    <Screen title="Profile" tabBarSpace right={<SyncIndicator />}>
      <Card style={styles.profile}>
        {session.user?.photoURL && !data.isGuest ? (
          <Image source={{ uri: session.user.photoURL }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.primaryMuted, alignItems: 'center', justifyContent: 'center' }]}>
            <Ionicons name="person" size={36} color={colors.secondary} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="subtitle">{data.isGuest ? 'Guest' : (session.user?.displayName ?? 'Spendy user')}</Text>
          <Text variant="caption" tone="muted">
            {data.isGuest ? 'Temporary session · nothing is saved' : session.user?.email}
          </Text>
          {!data.isGuest ? (
            <Text variant="small" tone="muted">
              Signed in with {session.user?.provider}
            </Text>
          ) : null}
        </View>
        {!data.isGuest ? <Button title="Edit" size="sm" variant="secondary" onPress={() => router.push('/settings/profile')} /> : null}
      </Card>

      {data.isGuest ? (
        <Banner tone="info" message="Create an account to save your records, sync across devices and upload receipts." actionLabel="Sign in" onAction={() => session.exitGuest()} />
      ) : null}

      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <ListRow icon="settings-outline" title="Settings" subtitle="Appearance, privacy, notifications" onPress={() => router.push('/settings')} />
        <Divider />
        <ListRow icon="cash-outline" title="Financial overview" subtitle="Balance, income, savings goal" onPress={() => router.push('/settings/financial-overview')} />
        <Divider />
        <ListRow icon="calendar-outline" title="Upcoming payments" onPress={() => router.push('/expenses/upcoming')} />
        <Divider />
        <ListRow icon="repeat-outline" title="Recurring payments" onPress={() => router.push('/expenses/recurring')} />
        <Divider />
        <ListRow icon="pricetags-outline" title="Categories" onPress={() => router.push('/settings/categories')} />
        <Divider />
        <ListRow icon="card-outline" title="Payment methods" onPress={() => router.push('/settings/payment-methods')} />
        {!data.isGuest ? (
          <>
            <Divider />
            <ListRow icon="document-text-outline" title="Export reports" subtitle="CSV or PDF" onPress={() => router.push('/settings/reports')} />
            <Divider />
            <ListRow icon="cloud-outline" title="Sync status" onPress={() => router.push('/settings/sync')} />
          </>
        ) : null}
        <Divider />
        <ListRow icon="heart-outline" title="Credits" subtitle={`Made by ${CREDITS.handle}`} onPress={() => router.push('/settings/credits')} />
      </Card>

      {data.isGuest ? (
        <Button title="Leave guest mode" variant="outline" icon="exit-outline" onPress={exitGuest} />
      ) : (
        <Button title="Log out" variant="danger" icon="log-out-outline" loading={busy} onPress={signOut} />
      )}
      <Text variant="small" tone="muted" align="center">
        Spendy v{APP_VERSION} · Made with ♥ by {CREDITS.handle}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 64, height: 64, borderRadius: 32 },
});
