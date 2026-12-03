import * as SecureStore from 'expo-secure-store';

/**
 * AsyncStorage-compatible adapter backed by the iOS Keychain / Android Keystore
 * (expo-secure-store). Firebase stores the refresh token through this adapter,
 * so session credentials never sit in plain AsyncStorage.
 *
 * SecureStore keys allow only [A-Za-z0-9._-] and values should stay small, so
 * keys are sanitised and values are split into chunks.
 */
const CHUNK = 1800;
const sanitize = (key: string) => `fb_${key.replace(/[^A-Za-z0-9._-]/g, '_')}`;
const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export const secureAuthStorage = {
  async getItem(key: string): Promise<string | null> {
    const base = sanitize(key);
    const countRaw = await SecureStore.getItemAsync(`${base}.n`, OPTS);
    if (!countRaw) return null;
    const count = Number(countRaw);
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${base}.${i}`, OPTS);
      if (part == null) return null; // incomplete write — treat as signed out
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const base = sanitize(key);
    const prev = Number((await SecureStore.getItemAsync(`${base}.n`, OPTS)) ?? 0);
    const chunks = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, 'g')) ?? [''];
    for (let i = 0; i < chunks.length; i++) await SecureStore.setItemAsync(`${base}.${i}`, chunks[i], OPTS);
    await SecureStore.setItemAsync(`${base}.n`, String(chunks.length), OPTS);
    for (let i = chunks.length; i < prev; i++) await SecureStore.deleteItemAsync(`${base}.${i}`, OPTS);
  },
  async removeItem(key: string): Promise<void> {
    const base = sanitize(key);
    const count = Number((await SecureStore.getItemAsync(`${base}.n`, OPTS)) ?? 0);
    await SecureStore.deleteItemAsync(`${base}.n`, OPTS);
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(`${base}.${i}`, OPTS);
  },
};
