import { GoogleSignin, isCancelledResponse, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import {
  GoogleAuthProvider,
  OAuthProvider,
  reauthenticateWithCredential,
  revokeAccessToken,
  signInWithCredential,
  signOut as fbSignOut,
  updateProfile,
  type AuthCredential,
  type User,
} from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { Platform } from 'react-native';
import { googleConfig, isGoogleConfigured } from '@/constants/config';
import { cloudFunctions, firebaseAuth, firestore } from '@/services/firebase/app';
import { SYNC_ENTITIES } from '@/services/synchronization/types';
import { AppError, toAppError } from '@/utils/errors';
import { logger } from '@/utils/logger';

let googleConfigured = false;
function configureGoogle() {
  if (googleConfigured) return;
  if (!isGoogleConfigured()) throw new AppError('not_configured', 'Google sign-in is not configured for this build. See docs/11-google-oauth.md.');
  GoogleSignin.configure({
    webClientId: googleConfig.webClientId,
    iosClientId: googleConfig.iosClientId || undefined,
    scopes: ['email', 'profile'],
  });
  googleConfigured = true;
}

/** Runs the native Google account picker and returns a Firebase credential. */
async function googleCredential(): Promise<AuthCredential> {
  configureGoogle();
  try {
    if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const res = await GoogleSignin.signIn();
    if (isCancelledResponse(res)) throw new AppError('auth_cancelled', 'Sign-in was cancelled.');
    const idToken = res.data.idToken;
    if (!idToken) throw new AppError('not_configured', 'Google did not return an ID token. Check the Web client ID configuration.');
    return GoogleAuthProvider.credential(idToken);
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED) throw new AppError('auth_cancelled', 'Sign-in was cancelled.');
      if (e.code === statusCodes.IN_PROGRESS) throw new AppError('auth_failed', 'A sign-in is already in progress.');
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE)
        throw new AppError('auth_failed', 'Google Play Services is missing or out of date on this device.');
      if (String(e.code) === '10' || /DEVELOPER_ERROR/.test(e.message))
        throw new AppError('not_configured', 'Google sign-in is misconfigured (SHA-1 fingerprint or client ID). See docs/31-troubleshooting.md.');
    }
    throw toAppError(e, 'Google sign-in failed. Please try again.');
  }
}

async function appleCredential(): Promise<{ credential: AuthCredential; fullName: string | null; authorizationCode: string | null }> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const res = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
    if (!res.identityToken) throw new AppError('auth_failed', 'Apple did not return an identity token.');
    const credential = new OAuthProvider('apple.com').credential({ idToken: res.identityToken, rawNonce });
    const fullName = [res.fullName?.givenName, res.fullName?.familyName].filter(Boolean).join(' ') || null;
    return { credential, fullName, authorizationCode: res.authorizationCode ?? null };
  } catch (e) {
    if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') throw new AppError('auth_cancelled', 'Sign-in was cancelled.');
    throw toAppError(e, 'Sign in with Apple failed. Please try again.');
  }
}

/** Firebase verifies the provider token server-side; we additionally require a verified email. */
async function finishSignIn(credential: AuthCredential, fallbackName?: string | null): Promise<User> {
  const auth = firebaseAuth();
  let user: User;
  try {
    user = (await signInWithCredential(auth, credential)).user;
  } catch (e) {
    throw toAppError(e, 'We could not sign you in. Please try again.');
  }
  if (!user.emailVerified) {
    await fbSignOut(auth).catch(() => undefined);
    throw new AppError('auth_failed', 'Your account email is not verified. Verify it with your provider and try again.');
  }
  if (!user.displayName && fallbackName) await updateProfile(user, { displayName: fallbackName }).catch(() => undefined);
  ensureUserProfile(user).catch((e) => logger.warn('auth', 'Profile document not written yet', e));
  return user;
}

export async function signInWithGoogle(): Promise<User> {
  return finishSignIn(await googleCredential());
}

export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  return AppleAuthentication.isAvailableAsync().catch(() => false);
}

export async function signInWithApple(): Promise<User> {
  const { credential, fullName } = await appleCredential();
  return finishSignIn(credential, fullName);
}

export function providerOf(user: User): string {
  const id = user.providerData[0]?.providerId ?? 'unknown';
  return id === 'google.com' ? 'Google' : id === 'apple.com' ? 'Apple' : id;
}

/** users/{uid} — public-ish profile only. Financial data never goes here. */
export async function ensureUserProfile(user: User, extra: { themePreference?: string } = {}): Promise<void> {
  const ref = doc(firestore(), 'users', user.uid);
  const snap = await getDoc(ref);
  await setDoc(
    ref,
    {
      uid: user.uid,
      displayName: user.displayName ?? null,
      email: user.email ?? null,
      photoURL: user.photoURL ?? null,
      currency: snap.exists() ? (snap.get('currency') ?? 'PHP') : 'PHP',
      timezone: snap.exists() ? (snap.get('timezone') ?? 'Asia/Manila') : 'Asia/Manila',
      themePreference: extra.themePreference ?? (snap.exists() ? (snap.get('themePreference') ?? 'system') : 'system'),
      ...(snap.exists() ? {} : { createdAt: serverTimestamp() }),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function updateUserProfile(patch: { displayName?: string; photoURL?: string | null }): Promise<void> {
  const user = firebaseAuth().currentUser;
  if (!user) throw new AppError('session_expired', 'Please sign in again.');
  try {
    await updateProfile(user, patch);
    await ensureUserProfile(user);
  } catch (e) {
    throw toAppError(e, 'Could not update your profile.');
  }
}

export async function signOutEverywhere(): Promise<void> {
  try {
    if (googleConfigured || isGoogleConfigured()) {
      configureGoogle();
      await GoogleSignin.signOut();
    }
  } catch (e) {
    logger.warn('auth', 'Google sign-out failed', e);
  }
  await fbSignOut(firebaseAuth());
}

/**
 * Re-verify identity before destructive operations (Firebase requires a recent login).
 * For Apple accounts, returns the fresh authorization code so its tokens can be revoked.
 */
export async function reauthenticate(): Promise<{ appleAuthorizationCode: string | null }> {
  const user = firebaseAuth().currentUser;
  if (!user) throw new AppError('session_expired', 'Please sign in again.');
  const provider = user.providerData[0]?.providerId;
  let appleAuthorizationCode: string | null = null;
  let credential: AuthCredential;
  if (provider === 'apple.com') {
    const apple = await appleCredential();
    credential = apple.credential;
    appleAuthorizationCode = apple.authorizationCode;
  } else {
    credential = await googleCredential();
  }
  try {
    await reauthenticateWithCredential(user, credential);
  } catch (e) {
    if ((e as { code?: string })?.code === 'auth/user-mismatch') throw new AppError('auth_failed', 'Please choose the same account you are signed in with.');
    throw toAppError(e, 'Could not confirm your identity.');
  }
  return { appleAuthorizationCode };
}

/**
 * Permanently deletes the account. Preferred path: the `deleteAccount` Cloud
 * Function (deletes Firestore data, Cloudinary images and the Auth user with
 * admin privileges). Fallback when Functions are not deployed: delete the
 * user's Firestore documents and the Auth user from the client.
 */
export async function deleteAccount(): Promise<void> {
  const user = firebaseAuth().currentUser;
  if (!user) throw new AppError('session_expired', 'Please sign in again.');
  const { appleAuthorizationCode } = await reauthenticate();
  // Apple requires apps to revoke Sign in with Apple tokens when an account is deleted.
  if (appleAuthorizationCode) {
    await revokeAccessToken(firebaseAuth(), appleAuthorizationCode).catch((e) => logger.warn('auth', 'Apple token revocation failed', e));
  }
  try {
    await httpsCallable(cloudFunctions(), 'deleteAccount')({});
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code !== 'functions/not-found' && code !== 'functions/unimplemented') throw toAppError(e, 'Account deletion failed. Nothing was deleted on this device.');
    logger.warn('auth', 'deleteAccount function unavailable — using client-side deletion');
    const db = firestore();
    for (const name of SYNC_ENTITIES) {
      const snap = await getDocs(collection(db, 'users', user.uid, name));
      for (const d of snap.docs) await deleteDoc(d.ref);
    }
    await deleteDoc(doc(db, 'users', user.uid));
    await user.delete();
  }
  try {
    configureGoogle();
    await GoogleSignin.revokeAccess();
  } catch {
    /* not a Google account or already revoked */
  }
  await fbSignOut(firebaseAuth()).catch(() => undefined);
}
