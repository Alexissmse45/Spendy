import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { IMAGE_LIMITS } from '@/constants/config';
import { newId } from '@/utils/id';
import { AppError } from '@/utils/errors';

export interface PickedImage {
  /** Persistent copy inside the app's document directory. */
  uri: string;
  mimeType: string;
  size: number;
}

const RECEIPTS_DIR = 'receipts';

function receiptsDir(scopeKey: string): Directory {
  const dir = new Directory(Paths.document, RECEIPTS_DIR, scopeKey);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/**
 * Lets the user pick or capture an image, validates type and size, and copies
 * it into app storage so it survives until upload succeeds (or forever, for
 * offline/guest use). `scopeKey` keeps guest and account files apart.
 */
export async function pickImage(source: 'camera' | 'library', scopeKey: string): Promise<PickedImage | null> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new AppError(
      'permission_denied',
      source === 'camera'
        ? 'Camera access is off. Enable it for Spendy in your device Settings to photograph receipts.'
        : 'Photo access is off. Enable it for Spendy in your device Settings to attach receipts.',
    );
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: false, exif: false };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const mimeType = (asset.mimeType ?? 'image/jpeg').toLowerCase();
  if (!IMAGE_LIMITS.allowedMime.includes(mimeType)) throw new AppError('validation', 'Please choose a JPG, PNG, HEIC or WebP image.');

  const src = new File(asset.uri);
  const size = asset.fileSize ?? src.size ?? 0;
  if (size > IMAGE_LIMITS.maxBytes) throw new AppError('validation', 'That image is larger than 8 MB. Please choose a smaller one.');

  const ext = mimeType.split('/')[1] === 'jpeg' ? 'jpg' : mimeType.split('/')[1];
  const dest = new File(receiptsDir(scopeKey), `${newId()}.${ext}`);
  await src.copy(dest);
  return { uri: dest.uri, mimeType, size };
}

export function deleteLocalImage(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* already gone */
  }
}

export function deleteAllLocalImages(scopeKey: string): void {
  try {
    const dir = new Directory(Paths.document, RECEIPTS_DIR, scopeKey);
    if (dir.exists) dir.delete();
  } catch {
    /* nothing to clean */
  }
}

export function mimeFromUri(uri: string): string {
  const ext = uri.split('.').pop()?.toLowerCase();
  return ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'heic' ? 'image/heic' : 'image/jpeg';
}
