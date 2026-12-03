import type { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Spendy app configuration.
 *
 * Build-time values come from environment variables (see .env.example).
 * Nothing secret belongs here: everything in this file ends up inside the app binary.
 */
const IOS_BUNDLE_ID = process.env.SPENDY_IOS_BUNDLE_ID ?? 'com.alexis2026.spendy';
const ANDROID_PACKAGE = process.env.SPENDY_ANDROID_PACKAGE ?? 'com.alexis2026.spendy';
const GOOGLE_IOS_URL_SCHEME =
  process.env.GOOGLE_IOS_URL_SCHEME ?? 'com.googleusercontent.apps.REPLACE_WITH_IOS_CLIENT_ID';
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Spendy',
  slug: 'spendy',
  owner: process.env.EXPO_OWNER || undefined,
  version: '1.0.0',
  scheme: 'spendy',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: false,
    bundleIdentifier: IOS_BUNDLE_ID,
    buildNumber: '1',
    usesAppleSignIn: true,
    infoPlist: {
      NSCameraUsageDescription: 'Spendy uses the camera to photograph receipts you attach to expenses.',
      NSPhotoLibraryUsageDescription: 'Spendy lets you attach receipt photos from your library.',
      NSFaceIDUsageDescription: 'Spendy uses Face ID to unlock your financial data.',
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: ANDROID_PACKAGE,
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: '#E9A94A',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    permissions: ['android.permission.USE_BIOMETRIC', 'android.permission.USE_FINGERPRINT'],
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    ['expo-sqlite', { useSQLCipher: true }],
    'expo-secure-store',
    'expo-sharing',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#FFF8EA',
        dark: { image: './assets/splash-icon.png', backgroundColor: '#1E140F' },
      },
    ],
    'expo-image',
    'expo-font',
    ['@react-native-google-signin/google-signin', { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }],
    '@react-native-community/datetimepicker',
    'expo-apple-authentication',
    ['expo-local-authentication', { faceIDPermission: 'Spendy uses Face ID to unlock your financial data.' }],
    [
      'expo-image-picker',
      {
        photosPermission: 'Spendy lets you attach receipt photos from your library.',
        cameraPermission: 'Spendy uses the camera to photograph receipts you attach to expenses.',
        microphonePermission: false,
      },
    ],
    ['expo-notifications', { color: '#D99A42', defaultChannel: 'reminders' }],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: EAS_PROJECT_ID ? { projectId: EAS_PROJECT_ID } : undefined,
  },
});
