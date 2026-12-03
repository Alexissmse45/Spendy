import type { Persistence } from 'firebase/auth';

/**
 * `getReactNativePersistence` exists only in the React Native build of
 * @firebase/auth. Its package.json lists a top-level "types" entry before the
 * "react-native" condition, so TypeScript never sees the RN declaration.
 * Metro resolves the RN build at runtime.
 */
declare module '@firebase/auth' {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
