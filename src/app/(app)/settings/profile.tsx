import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Divider } from '@/components/common/Controls';
import { Banner } from '@/components/common/Feedback';
import { TextField } from '@/components/common/Fields';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { useData } from '@/contexts/DataContext';
import { useSession } from '@/contexts/SessionContext';
import { updateUserProfile } from '@/services/auth/authService';
import { uploadImage } from '@/services/cloudinary/cloudinary';
import { deleteLocalImage, mimeFromUri, pickImage } from '@/services/cloudinary/imagePicker';
import { spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { toAppError } from '@/utils/errors';
import { validateName } from '@/validation/forms';

export default function ProfileSettings() {
  const { colors } = useTheme();
  const session = useSession();
  const data = useData();
  const [name, setName] = useState(session.user?.displayName ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const saveName = async () => {
    const v = validateName(name, 'Display name', 50);
    if (v.error) return setNameError(v.error);
    setNameError(null);
    setSaving(true);
    try {
      await updateUserProfile({ displayName: v.value });
      session.refreshUser();
      setMessage({ tone: 'success', text: 'Display name updated.' });
    } catch (e) {
      setMessage({ tone: 'error', text: toAppError(e, 'Could not update your name. Check your connection and try again.').userMessage });
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async (source: 'camera' | 'library') => {
    setUploading(true);
    setMessage(null);
    let local: string | null = null;
    try {
      const img = await pickImage(source, data.scopeKey);
      if (!img) return;
      local = img.uri;
      const up = await uploadImage(img.uri, mimeFromUri(img.uri), 'avatar');
      await updateUserProfile({ photoURL: up.secureUrl });
      session.refreshUser();
      setMessage({ tone: 'success', text: 'Profile picture updated.' });
    } catch (e) {
      setMessage({ tone: 'error', text: toAppError(e, 'Could not update your photo. Profile pictures need an internet connection.').userMessage });
    } finally {
      deleteLocalImage(local);
      setUploading(false);
    }
  };

  return (
    <Screen title="Profile" back>
      {message ? <Banner tone={message.tone} message={message.text} /> : null}
      <Card style={styles.center}>
        {session.user?.photoURL ? (
          <Image source={{ uri: session.user.photoURL }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.primaryMuted, alignItems: 'center', justifyContent: 'center' }]}>
            <Ionicons name="person" size={44} color={colors.secondary} />
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button title="Take photo" size="sm" variant="outline" icon="camera-outline" loading={uploading} onPress={() => changePhoto('camera')} />
          <Button title="Choose photo" size="sm" variant="secondary" icon="image-outline" disabled={uploading} onPress={() => changePhoto('library')} />
        </View>
        {session.user?.photoURL ? (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              Alert.alert('Remove profile picture?', undefined, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Remove', style: 'destructive', onPress: () => updateUserProfile({ photoURL: null }).then(session.refreshUser).catch((e) => setMessage({ tone: 'error', text: toAppError(e).userMessage })) },
              ])
            }
          >
            <Text variant="caption" tone="error">
              Remove photo
            </Text>
          </Pressable>
        ) : null}
      </Card>
      <TextField label="Display name" value={name} onChangeText={setName} maxLength={50} error={nameError} autoCapitalize="words" />
      <Button title="Save name" loading={saving} onPress={saveName} />
      <Card>
        <Row label="Email" value={session.user?.email ?? '—'} />
        <Divider />
        <Row label="Sign-in provider" value={session.user?.provider ?? '—'} />
        <Divider />
        <Row label="Local data" value={data.encrypted ? 'Encrypted on this device' : 'Stored in app sandbox'} />
      </Card>
      <Text variant="caption" tone="muted">
        Your email comes from your sign-in provider and can’t be changed here. Financial details are never part of your public profile.
      </Text>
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

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: spacing.md },
  avatar: { width: 96, height: 96, borderRadius: 48 },
});
