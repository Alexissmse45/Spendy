import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

/**
 * App lock: optional PIN (salted SHA-256, stored in the Keychain/Keystore) and
 * optional biometrics. Settings are per identity (scopeKey) and device-local.
 */
export interface LockConfig {
  pinEnabled: boolean;
  biometricsEnabled: boolean;
}

const k = (scopeKey: string, name: string) => `spendy.lock.${scopeKey.replace(/[^A-Za-z0-9_-]/g, '')}.${name}`;
const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

async function hash(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function getLockConfig(scopeKey: string): Promise<LockConfig> {
  const [pin, bio] = await Promise.all([SecureStore.getItemAsync(k(scopeKey, 'pinHash'), OPTS), SecureStore.getItemAsync(k(scopeKey, 'bio'), OPTS)]);
  return { pinEnabled: !!pin, biometricsEnabled: !!pin && bio === '1' };
}

export async function setPin(scopeKey: string, pin: string): Promise<void> {
  const salt = Array.from(Crypto.getRandomBytes(16), (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(k(scopeKey, 'salt'), salt, OPTS);
  await SecureStore.setItemAsync(k(scopeKey, 'pinHash'), await hash(pin, salt), OPTS);
  await SecureStore.deleteItemAsync(k(scopeKey, 'fails'), OPTS);
}

export async function removePin(scopeKey: string): Promise<void> {
  for (const n of ['salt', 'pinHash', 'bio', 'fails', 'lockedUntil']) await SecureStore.deleteItemAsync(k(scopeKey, n), OPTS);
}

export type PinCheck = { ok: true } | { ok: false; remaining: number; lockedForMs: number };

export async function verifyPin(scopeKey: string, pin: string): Promise<PinCheck> {
  const lockedUntil = Number((await SecureStore.getItemAsync(k(scopeKey, 'lockedUntil'), OPTS)) ?? 0);
  if (lockedUntil > Date.now()) return { ok: false, remaining: 0, lockedForMs: lockedUntil - Date.now() };
  const [salt, stored] = await Promise.all([SecureStore.getItemAsync(k(scopeKey, 'salt'), OPTS), SecureStore.getItemAsync(k(scopeKey, 'pinHash'), OPTS)]);
  if (!salt || !stored) return { ok: true };
  if ((await hash(pin, salt)) === stored) {
    await SecureStore.deleteItemAsync(k(scopeKey, 'fails'), OPTS);
    return { ok: true };
  }
  const fails = Number((await SecureStore.getItemAsync(k(scopeKey, 'fails'), OPTS)) ?? 0) + 1;
  if (fails >= MAX_ATTEMPTS) {
    await SecureStore.setItemAsync(k(scopeKey, 'lockedUntil'), String(Date.now() + LOCKOUT_MS), OPTS);
    await SecureStore.setItemAsync(k(scopeKey, 'fails'), '0', OPTS);
    return { ok: false, remaining: 0, lockedForMs: LOCKOUT_MS };
  }
  await SecureStore.setItemAsync(k(scopeKey, 'fails'), String(fails), OPTS);
  return { ok: false, remaining: MAX_ATTEMPTS - fails, lockedForMs: 0 };
}

export async function biometricsAvailable(): Promise<{ available: boolean; label: string }> {
  try {
    const [hw, enrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const label = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'Face ID / Face Unlock' : 'Fingerprint';
    return { available: hw && enrolled, label };
  } catch {
    return { available: false, label: 'Biometrics' };
  }
}

export async function setBiometrics(scopeKey: string, enabled: boolean): Promise<void> {
  if (enabled) await SecureStore.setItemAsync(k(scopeKey, 'bio'), '1', OPTS);
  else await SecureStore.deleteItemAsync(k(scopeKey, 'bio'), OPTS);
}

export async function authenticateBiometric(reason = 'Unlock Spendy'): Promise<boolean> {
  try {
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: 'Use PIN', disableDeviceFallback: true });
    return res.success;
  } catch {
    return false;
  }
}
