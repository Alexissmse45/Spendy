import React, { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Divider, Section } from '@/components/common/Controls';
import { Banner } from '@/components/common/Feedback';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { useSession } from '@/contexts/SessionContext';
import { spacing } from '@/theme/colors';
import { toAppError } from '@/utils/errors';

const ENTITY_LABEL: Record<string, string> = {
  transactions: 'Transaction',
  categories: 'Category',
  paymentMethods: 'Payment method',
  budgets: 'Budget',
  scheduledExpenses: 'Scheduled payment',
  financialSettings: 'Financial settings',
};

export default function SyncStatus() {
  const data = useData();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const s = data.sync;

  if (data.isGuest) {
    return (
      <Screen title="Sync" back>
        <Banner tone="info" message="Guest mode never syncs. Sign in with Google to back up your records and use them on other devices." />
      </Screen>
    );
  }

  return (
    <Screen title="Sync & sessions" back>
      {session.needsReauth ? (
        <Banner tone="error" message="Your session expired. Sign in again to resume syncing — nothing on this device is lost." actionLabel="Sign in" onAction={() => session.reauthenticate().then(() => data.syncNow()).catch(() => undefined)} />
      ) : null}
      <Card>
        <Row label="Connection" value={s.online ? 'Online' : 'Offline'} />
        <Divider />
        <Row label="Waiting to sync" value={String(s.pending)} />
        <Divider />
        <Row label="Failed (retrying)" value={String(s.failed)} />
        <Divider />
        <Row label="Last successful sync" value={s.lastSyncedAt ? new Date(s.lastSyncedAt).toLocaleString() : 'Not yet'} />
        <Divider />
        <Row label="Signed in as" value={session.user?.email ?? '—'} />
      </Card>
      <Button
        title={s.syncing ? 'Syncing…' : 'Sync now'}
        icon="sync"
        loading={busy || s.syncing}
        onPress={async () => {
          setBusy(true);
          try {
            await data.syncNow();
            await data.retryUploads();
          } catch (e) {
            toAppError(e);
          } finally {
            setBusy(false);
          }
        }}
      />
      <Text variant="caption" tone="muted">
        Changes are saved on this device first, then uploaded automatically when you’re online, when the app opens, and every few minutes. Failed attempts retry with increasing delays.
      </Text>

      <Section title="Updated on another device">
        {s.conflicts.length ? (
          s.conflicts.map((c) => (
            <Card key={c.id} style={{ gap: spacing.sm }}>
              <Text weight="700">
                {ENTITY_LABEL[c.entity] ?? c.entity}
                {typeof c.remote.description === 'string' && c.remote.description ? ` · ${c.remote.description}` : typeof c.remote.title === 'string' ? ` · ${c.remote.title}` : ''}
              </Text>
              <Text variant="caption" tone="muted">
                {c.winner === 'remote'
                  ? 'A newer edit from another device was kept. Your older edit from this device was not applied.'
                  : 'Your edit was newer and replaced an older change from another device.'}{' '}
                Detected {new Date(c.detectedAt).toLocaleString()}.
              </Text>
              {c.winner === 'remote' && typeof c.local.amountMinor === 'number' ? (
                <Text variant="caption">Your unapplied amount was {(c.local.amountMinor / 100).toFixed(2)}. Edit the record if you want to change it again.</Text>
              ) : null}
              <View style={{ alignItems: 'flex-start' }}>
                <Button title="Dismiss" size="sm" variant="secondary" onPress={() => data.dismissConflict(c.id)} />
              </View>
            </Card>
          ))
        ) : (
          <Text tone="muted">No conflicts. 🎉</Text>
        )}
      </Section>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.md, gap: spacing.md }}>
      <Text tone="muted">{label}</Text>
      <Text weight="600" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}
