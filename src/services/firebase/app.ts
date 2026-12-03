import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, initializeAuth, type Auth } from 'firebase/auth';
// `firebase/auth` re-exports `@firebase/auth`; importing the latter directly lets both
// Metro and TypeScript resolve its "react-native" export condition, which is where
// getReactNativePersistence lives. It is the same module instance at runtime.
import { getReactNativePersistence } from '@firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, getFirestore, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { emulatorConfig, firebaseConfig, functionsRegion, isFirebaseConfigured } from '@/constants/config';
import { AppError } from '@/utils/errors';
import { secureAuthStorage } from './secureAuthStorage';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let functions: Functions | null = null;

function init() {
  if (app) return;
  if (!isFirebaseConfigured()) {
    throw new AppError('not_configured', 'Cloud features are not configured for this build. You can still continue as a guest.');
  }
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  try {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(secureAuthStorage) });
  } catch {
    auth = getAuth(app); // already initialised (fast refresh)
  }
  try {
    db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch {
    db = getFirestore(app);
  }
  functions = getFunctions(app, functionsRegion);

  if (emulatorConfig.enabled) {
    const host = emulatorConfig.host;
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connectFunctionsEmulator(functions, host, 5001);
  }
}

export function firebaseAuth(): Auth {
  init();
  return auth!;
}

export function firestore(): Firestore {
  init();
  return db!;
}

export function cloudFunctions(): Functions {
  init();
  return functions!;
}
