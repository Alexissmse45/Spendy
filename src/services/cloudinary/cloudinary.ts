import { httpsCallable } from 'firebase/functions';
import { cloudFunctions } from '@/services/firebase/app';
import { AppError, toAppError } from '@/utils/errors';

export type UploadPurpose = 'receipt' | 'avatar';

interface SignatureResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  uploadPreset: string;
}

export interface UploadedImage {
  secureUrl: string;
  publicId: string;
}

/**
 * Signed upload flow:
 *  1. App asks the `getCloudinarySignature` Cloud Function (requires Firebase auth).
 *  2. The function signs {folder, timestamp, upload_preset} with the API secret, which
 *     never leaves the server, and restricts the folder to spendy/{uid}/...
 *  3. App posts the file directly to Cloudinary with that signature.
 */
async function getSignature(purpose: UploadPurpose): Promise<SignatureResponse> {
  try {
    const res = await httpsCallable<{ purpose: UploadPurpose }, SignatureResponse>(cloudFunctions(), 'getCloudinarySignature')({ purpose });
    return res.data;
  } catch (e) {
    throw toAppError(e, 'Could not prepare the image upload.');
  }
}

export function isTrustedCloudinaryUrl(url: string, cloudName?: string): boolean {
  const prefix = cloudName ? `https://res.cloudinary.com/${cloudName}/` : 'https://res.cloudinary.com/';
  return url.startsWith(prefix);
}

export async function uploadImage(localUri: string, mimeType: string, purpose: UploadPurpose): Promise<UploadedImage> {
  const sig = await getSignature(purpose);
  const form = new FormData();
  const ext = mimeType.split('/')[1] ?? 'jpg';
  // React Native FormData accepts {uri, name, type} file descriptors.
  form.append('file', { uri: localUri, name: `upload.${ext}`, type: mimeType } as unknown as Blob);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  form.append('upload_preset', sig.uploadPreset);

  let res: Response;
  try {
    res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(sig.cloudName)}/image/upload`, { method: 'POST', body: form });
  } catch (e) {
    throw toAppError(e, 'Upload failed. The image is kept on this device and will retry.');
  }
  let body: { secure_url?: string; public_id?: string; error?: { message?: string } } = {};
  try {
    body = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok || !body.secure_url || !body.public_id) {
    throw new AppError('upload', 'Cloudinary rejected the upload. The image is kept on this device — you can retry.', { retryable: true });
  }
  if (!isTrustedCloudinaryUrl(body.secure_url, sig.cloudName) || !body.public_id.startsWith(sig.folder)) {
    throw new AppError('upload', 'The upload response could not be verified.', { retryable: true });
  }
  return { secureUrl: body.secure_url, publicId: body.public_id };
}

/** Server-side deletion (the function verifies the image belongs to the caller). Best effort. */
export async function deleteImage(publicId: string): Promise<void> {
  await httpsCallable<{ publicId: string }, { ok: boolean }>(cloudFunctions(), 'deleteCloudinaryImage')({ publicId });
}
