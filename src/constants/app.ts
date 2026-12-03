import Constants from 'expo-constants';

export const APP_NAME = 'Spendy';
export const APP_TAGLINE = 'Know where your money goes.';
export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

/** Credits shown on Settings › Credits and the welcome screen. */
export const CREDITS = {
  handle: '@alexis2026',
  developer: { role: 'Design & development', name: '@alexis2026' },
  brand: { role: 'Brand identity', detail: 'Leather wallet & Philippine sun mark' },
  year: 2026,
  team: [
    { role: 'Product, design & development', who: '@alexis2026' },
    { role: 'Brand identity — wallet & sun mark', who: '@alexis2026' },
    { role: 'Engineering assistance', who: 'Claude Code (Anthropic)' },
  ],
  services: [
    { name: 'Expo & EAS', use: 'App framework, builds and distribution' },
    { name: 'Firebase', use: 'Authentication, Cloud Firestore, Cloud Functions' },
    { name: 'Cloudinary', use: 'Receipt and profile image hosting' },
  ],
  openSource: [
    { name: 'React Native', license: 'MIT' },
    { name: 'Expo SDK & Expo Router', license: 'MIT' },
    { name: 'React Native Reanimated', license: 'MIT' },
    { name: 'React Native Gesture Handler', license: 'MIT' },
    { name: 'Lottie React Native', license: 'Apache-2.0' },
    { name: 'React Native SVG', license: 'MIT' },
    { name: 'Firebase JS SDK', license: 'Apache-2.0' },
    { name: 'React Native Google Sign-In', license: 'MIT' },
    { name: 'NetInfo', license: 'MIT' },
    { name: 'AsyncStorage', license: 'MIT' },
    { name: 'DateTimePicker', license: 'MIT' },
    { name: 'Ionicons (via @expo/vector-icons)', license: 'MIT' },
  ],
} as const;
