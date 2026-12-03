import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Card } from '@/components/common/Card';
import { Divider, ListRow, Section } from '@/components/common/Controls';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { APP_VERSION, CREDITS } from '@/constants/app';
import { useData } from '@/contexts/DataContext';
import { useSession } from '@/contexts/SessionContext';
import { useTheme } from '@/theme/ThemeProvider';
import { toAppError } from '@/utils/errors';

export default function Settings() {
  const router = useRouter();
  const session = useSession();
  const data = useData();
  const { preference } = useTheme();
  const [busy, setBusy] = useState(false);

  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your Spendy account, all synced financial records and uploaded receipts. You will be asked to confirm with Google/Apple. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete permanently',
          style: 'destructive',
          onPress: async () => {
            if (busy) return;
            setBusy(true);
            try {
              await session.deleteAccount();
            } catch (e) {
              const err = toAppError(e);
              if (err.kind !== 'auth_cancelled') Alert.alert('Account not deleted', err.userMessage);
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <Screen title="Settings" back>
      {!data.isGuest ? (
        <Section title="Account">
          <Card padded={false} style={{ paddingHorizontal: 16 }}>
            <ListRow icon="person-circle-outline" title="Profile" subtitle={session.user?.email ?? undefined} onPress={() => router.push('/settings/profile')} />
          </Card>
        </Section>
      ) : null}
      <Section title="Preferences">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <ListRow icon="color-palette-outline" title="Appearance" value={{ light: 'Light', dark: 'Dark', system: 'System' }[preference]} onPress={() => router.push('/settings/appearance')} />
          <Divider />
          <ListRow icon="cash-outline" title="Financial overview" subtitle="Starting balance, income, savings goal, currency" onPress={() => router.push('/settings/financial-overview')} />
          <Divider />
          <ListRow icon="notifications-outline" title="Notifications" onPress={() => router.push('/settings/notifications')} />
          <Divider />
          <ListRow icon="pricetags-outline" title="Categories" onPress={() => router.push('/settings/categories')} />
          <Divider />
          <ListRow icon="card-outline" title="Payment methods" onPress={() => router.push('/settings/payment-methods')} />
        </Card>
      </Section>
      <Section title="Privacy & security">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <ListRow icon="lock-closed-outline" title="PIN, biometrics & privacy" onPress={() => router.push('/settings/privacy')} />
          {!data.isGuest ? (
            <>
              <Divider />
              <ListRow icon="cloud-outline" title="Sync & sessions" onPress={() => router.push('/settings/sync')} />
            </>
          ) : null}
        </Card>
      </Section>
      <Section title="About">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <ListRow icon="shield-checkmark-outline" title="Privacy policy" onPress={() => router.push({ pathname: '/settings/legal', params: { doc: 'privacy' } })} />
          <Divider />
          <ListRow icon="document-outline" title="Terms and conditions" onPress={() => router.push({ pathname: '/settings/legal', params: { doc: 'terms' } })} />
          <Divider />
          <ListRow icon="heart-outline" title="Credits" subtitle={`Made by ${CREDITS.handle}`} onPress={() => router.push('/settings/credits')} />
          <Divider />
          <ListRow icon="information-circle-outline" title="Version" value={APP_VERSION} chevron={false} />
        </Card>
      </Section>
      {!data.isGuest ? (
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <ListRow icon="trash-outline" title={busy ? 'Deleting…' : 'Delete account'} destructive onPress={deleteAccount} />
        </Card>
      ) : null}
      <Text variant="small" tone="muted" align="center">
        Spendy v{APP_VERSION} · {CREDITS.handle}
      </Text>
    </Screen>
  );
}
