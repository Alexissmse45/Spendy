/**
 * Client configuration read from EXPO_PUBLIC_* variables (inlined at build time).
 * These values are public by design — never add secrets here.
 * Must use static `process.env.EXPO_PUBLIC_X` access so Expo can inline them.
 */
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

export const functionsRegion = process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION || 'asia-southeast1';

export const googleConfig = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
};

export const emulatorConfig = {
  enabled: process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true',
  host: process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST || '127.0.0.1',
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

export function isGoogleConfigured(): boolean {
  return Boolean(googleConfig.webClientId);
}

/** Receipt upload limits (validated on device before upload). */
export const IMAGE_LIMITS = {
  maxBytes: 8 * 1024 * 1024,
  allowedMime: ['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'],
};
