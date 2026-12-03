/**
 * Spendy Cloud Functions (2nd gen, callable).
 *
 *  getCloudinarySignature  — signs a Cloudinary upload for the signed-in user (API secret stays server-side)
 *  deleteCloudinaryImage   — deletes one of the caller's own images
 *  deleteAccount           — deletes all Firestore data, Cloudinary images and the Auth user
 *
 * Configuration (see docs/16-cloud-functions.md):
 *   functions/.env         CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_UPLOAD_PRESET
 *   Secret Manager         CLOUDINARY_API_SECRET  (firebase functions:secrets:set CLOUDINARY_API_SECRET)
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { defineSecret, defineString } from 'firebase-functions/params';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { v2 as cloudinary } from 'cloudinary';
import { buildUploadParams, isOwnPublicId, userFolder, type UploadPurpose } from './cloudinaryParams';

initializeApp();
setGlobalOptions({ region: 'asia-southeast1', maxInstances: 10 });

const CLOUD_NAME = defineString('CLOUDINARY_CLOUD_NAME');
const API_KEY = defineString('CLOUDINARY_API_KEY');
const UPLOAD_PRESET = defineString('CLOUDINARY_UPLOAD_PRESET', { default: 'spendy_signed' });
const API_SECRET = defineSecret('CLOUDINARY_API_SECRET');

function configureCloudinary() {
  cloudinary.config({ cloud_name: CLOUD_NAME.value(), api_key: API_KEY.value(), api_secret: API_SECRET.value(), secure: true });
}

/** Rejects unauthenticated, anonymous or unverified callers. Returns the uid. */
function requireUser(req: CallableRequest<unknown>): string {
  const auth = req.auth;
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in required.');
  if (auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('permission-denied', 'Guest sessions cannot use cloud features.');
  if (auth.token.email_verified !== true) throw new HttpsError('permission-denied', 'A verified email is required.');
  return auth.uid;
}

export const getCloudinarySignature = onCall({ secrets: [API_SECRET] }, (req: CallableRequest<{ purpose?: string }>) => {
  const uid = requireUser(req);
  const purpose = req.data?.purpose;
  if (purpose !== 'receipt' && purpose !== 'avatar') throw new HttpsError('invalid-argument', 'purpose must be "receipt" or "avatar".');
  if (!CLOUD_NAME.value() || !API_KEY.value()) throw new HttpsError('failed-precondition', 'Cloudinary is not configured.');

  const params = buildUploadParams(uid, purpose as UploadPurpose, UPLOAD_PRESET.value(), Math.floor(Date.now() / 1000));
  const signature = cloudinary.utils.api_sign_request({ ...params }, API_SECRET.value());
  return {
    cloudName: CLOUD_NAME.value(),
    apiKey: API_KEY.value(),
    timestamp: params.timestamp,
    signature,
    folder: params.folder,
    uploadPreset: params.upload_preset,
  };
});

export const deleteCloudinaryImage = onCall({ secrets: [API_SECRET] }, async (req: CallableRequest<{ publicId?: string }>) => {
  const uid = requireUser(req);
  const publicId = req.data?.publicId;
  if (typeof publicId !== 'string' || !isOwnPublicId(uid, publicId)) throw new HttpsError('permission-denied', 'You can only delete your own images.');
  configureCloudinary();
  const res = await cloudinary.uploader.destroy(publicId, { invalidate: true, resource_type: 'image' });
  return { ok: res.result === 'ok' || res.result === 'not found' };
});

export const deleteAccount = onCall({ secrets: [API_SECRET], timeoutSeconds: 300 }, async (req: CallableRequest<unknown>) => {
  const uid = requireUser(req);
  // Require a recent sign-in (client re-authenticates first).
  const authTime = Number(req.auth?.token.auth_time ?? 0);
  if (Date.now() / 1000 - authTime > 10 * 60) throw new HttpsError('failed-precondition', 'Please sign in again before deleting your account.');

  const db = getFirestore();
  await db.recursiveDelete(db.doc(`users/${uid}`));

  try {
    configureCloudinary();
    await cloudinary.api.delete_resources_by_prefix(userFolder(uid) + '/');
  } catch (e) {
    // Do not block account deletion; log without personal data.
    logger.warn('Cloudinary cleanup failed during account deletion', { error: (e as Error).message });
  }

  await getAuth().deleteUser(uid);
  return { ok: true };
});
