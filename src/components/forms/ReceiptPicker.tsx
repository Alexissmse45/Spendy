import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/common/Button';
import { FieldLabel } from '@/components/common/Fields';
import { Text } from '@/components/common/Text';
import { pickImage } from '@/services/cloudinary/imagePicker';
import type { ImageStatus } from '@/types/models';
import { radius, spacing } from '@/theme/colors';
import { useTheme } from '@/theme/ThemeProvider';
import { toAppError } from '@/utils/errors';

const STATUS_TEXT: Record<ImageStatus, string> = {
  none: '',
  local: 'Saved on this device · uploads when online',
  uploading: 'Uploading…',
  uploaded: 'Uploaded',
  failed: 'Upload failed · kept on this device',
};

/** Pick / capture / preview / replace / remove a receipt image. */
export function ReceiptPicker({
  uri,
  status,
  scopeKey,
  isGuest,
  onPicked,
  onRemove,
  onRetry,
  label = 'Receipt',
}: {
  uri: string | null;
  status: ImageStatus;
  scopeKey: string;
  isGuest: boolean;
  onPicked: (localUri: string) => void;
  onRemove: () => void;
  onRetry?: () => void;
  label?: string;
}) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState(false);

  const choose = async (source: 'camera' | 'library') => {
    setBusy(true);
    try {
      const img = await pickImage(source, scopeKey);
      if (img) onPicked(img.uri);
    } catch (e) {
      Alert.alert('Image not added', toAppError(e, 'Could not add that image.').userMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <FieldLabel label={label} optional />
      {uri ? (
        <View style={[styles.preview, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Pressable accessibilityRole="imagebutton" accessibilityLabel="View receipt" onPress={() => setViewer(true)}>
            <Image source={{ uri }} style={styles.thumb} contentFit="cover" transition={150} />
          </Pressable>
          <View style={{ flex: 1, gap: 6 }}>
            <Text variant="caption" tone={status === 'failed' ? 'error' : 'muted'}>
              {isGuest ? 'Guest mode · stored temporarily on this device' : STATUS_TEXT[status]}
            </Text>
            <View style={styles.actions}>
              <Button title="Replace" size="sm" variant="outline" onPress={() => choose('library')} />
              <Button title="Remove" size="sm" variant="ghost" onPress={onRemove} />
              {status === 'failed' && onRetry ? <Button title="Retry" size="sm" variant="secondary" icon="refresh" onPress={onRetry} /> : null}
            </View>
          </View>
        </View>
      ) : (
        <View style={[styles.drop, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {busy ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              <Pressable accessibilityRole="button" accessibilityLabel="Take a photo" onPress={() => choose('camera')} style={styles.dropBtn}>
                <Ionicons name="camera-outline" size={24} color={colors.primary} />
                <Text variant="caption">Take photo</Text>
              </Pressable>
              <View style={{ width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.border }} />
              <Pressable accessibilityRole="button" accessibilityLabel="Choose from library" onPress={() => choose('library')} style={styles.dropBtn}>
                <Ionicons name="image-outline" size={24} color={colors.primary} />
                <Text variant="caption">Choose image</Text>
              </Pressable>
            </>
          )}
        </View>
      )}
      <Modal visible={viewer} transparent animationType="fade" onRequestClose={() => setViewer(false)}>
        <Pressable style={styles.viewer} onPress={() => setViewer(false)} accessibilityLabel="Close receipt">
          {uri ? <Image source={{ uri }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
          <Text style={{ color: '#fff', marginTop: spacing.md }}>Tap to close</Text>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', gap: spacing.md, borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, alignItems: 'center' },
  thumb: { width: 72, height: 72, borderRadius: radius.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  drop: { flexDirection: 'row', borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, minHeight: 80, alignItems: 'center', justifyContent: 'center' },
  dropBtn: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: spacing.md },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
});
