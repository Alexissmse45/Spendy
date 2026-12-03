import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Divider } from '@/components/common/Controls';
import { Banner } from '@/components/common/Feedback';
import { SwitchRow, TextField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { useLock } from '@/contexts/LockContext';
import { authenticateBiometric, biometricsAvailable, removePin, setBiometrics, setPin, verifyPin } from '@/services/security/appLock';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { validatePin } from '@/validation/forms';

export default function Privacy() {
  const { colors } = useTheme();
  const data = useData();
  const lock = useLock();
  const [bio, setBio] = useState({ available: false, label: 'Biometrics' });
  const [pinModal, setPinModal] = useState<'set' | 'remove' | null>(null);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const ps = data.settings?.privacySettings ?? { hideBalances: false, protectFinancialOverview: false };

  useEffect(() => {
    biometricsAvailable().then(setBio);
  }, []);

  const savePrivacy = (patch: Partial<typeof ps>) => data.saveFinancialSettings({ privacySettings: { ...ps, ...patch } }).catch((e) => Alert.alert('Not saved', String(e?.userMessage ?? e)));

  const submitPin = async () => {
    if (pinModal === 'set') {
      const err = validatePin(pin1);
      if (err) return setPinError(err);
      if (pin1 !== pin2) return setPinError('PINs do not match.');
      await setPin(data.scopeKey, pin1);
    } else {
      const res = await verifyPin(data.scopeKey, pin1);
      if (!res.ok) return setPinError(res.lockedForMs ? 'Too many attempts. Wait a moment.' : 'Incorrect PIN.');
      await removePin(data.scopeKey);
      if (ps.protectFinancialOverview) savePrivacy({ protectFinancialOverview: false });
    }
    await lock.refreshConfig();
    setPinModal(null);
    setPin1('');
    setPin2('');
    setPinError(null);
  };

  const toggleBio = async (v: boolean) => {
    if (v && !(await authenticateBiometric('Confirm to enable biometric unlock'))) return;
    await setBiometrics(data.scopeKey, v);
    await lock.refreshConfig();
  };

  return (
    <Screen title="Privacy & security" back>
      <Card>
        <SwitchRow label="Hide balances" description="Show ₱ •••••• instead of amounts across the app. Tap the eye on the dashboard to toggle quickly." value={ps.hideBalances} onChange={(v) => savePrivacy({ hideBalances: v })} />
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="subtitle">App lock</Text>
        <Text variant="caption" tone="muted">
          Require a PIN when opening Spendy and after it has been in the background for more than a minute. The PIN is stored as a salted hash in your device’s secure keystore.
        </Text>
        {lock.config.pinEnabled ? (
          <>
            <Button title="Change PIN" variant="secondary" onPress={() => setPinModal('set')} />
            <Button title="Turn off PIN" variant="ghost" onPress={() => setPinModal('remove')} />
            <Divider />
            <SwitchRow
              label={`Unlock with ${bio.label}`}
              description={bio.available ? 'Use your fingerprint or face instead of the PIN.' : 'Not available — set up biometrics in your device settings.'}
              value={lock.config.biometricsEnabled}
              disabled={!bio.available}
              onChange={toggleBio}
            />
            <Divider />
            <SwitchRow
              label="Protect Financial Overview"
              description="Ask for PIN/biometrics again before showing salary and balance settings."
              value={ps.protectFinancialOverview}
              onChange={(v) => savePrivacy({ protectFinancialOverview: v })}
            />
          </>
        ) : (
          <Button title="Set up a PIN" icon="keypad-outline" onPress={() => setPinModal('set')} />
        )}
      </Card>
      {data.isGuest ? <Banner tone="info" message="Guest mode: your PIN is removed when you leave guest mode." /> : null}
      <Card style={{ gap: 6 }}>
        <Text variant="subtitle">How Spendy protects your data</Text>
        <Text variant="caption" tone="muted">
          • Your records are stored in an encrypted database on this device{data.encrypted ? '' : ' (encryption unavailable in this build)'}.{'\n'}• Cloud data is only readable by your account (Firestore Security Rules).{'\n'}• Session tokens are kept in the
          secure keystore.{'\n'}• Signing out removes your financial data from this device.{'\n'}• Notifications don’t include amounts unless you allow it.
        </Text>
      </Card>

      <Modal visible={!!pinModal} transparent animationType="fade" onRequestClose={() => setPinModal(null)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setPinModal(null)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.background }]}>
            <Text variant="subtitle">{pinModal === 'set' ? 'Choose a 4–6 digit PIN' : 'Enter your current PIN'}</Text>
            <TextField label="PIN" value={pin1} onChangeText={(t) => setPin1(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" secureTextEntry autoFocus />
            {pinModal === 'set' ? <TextField label="Confirm PIN" value={pin2} onChangeText={(t) => setPin2(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" secureTextEntry /> : null}
            {pinError ? (
              <Text variant="caption" tone="error">
                {pinError}
              </Text>
            ) : null}
            <Button title={pinModal === 'set' ? 'Save PIN' : 'Turn off PIN'} onPress={submitPin} />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  sheet: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
});
