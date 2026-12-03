import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAuthStateChanged, type User } from 'firebase/auth';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isFirebaseConfigured } from '@/constants/config';
import type { DataScope } from '@/database/sqlite/connection';
import * as authService from '@/services/auth/authService';
import { firebaseAuth } from '@/services/firebase/app';
import type { UserProfile } from '@/types/models';
import { logger } from '@/utils/logger';
import { wipeScope } from './dataRegistry';

export type SessionStatus = 'loading' | 'signedOut' | 'guest' | 'user';

interface SessionValue {
  status: SessionStatus;
  user: UserProfile | null;
  scope: DataScope | null;
  cloudAvailable: boolean;
  onboardingSeen: boolean;
  /** Set when Firebase rejects the session (expired/revoked) — UI asks to sign in again. */
  needsReauth: boolean;
  markOnboardingSeen: () => Promise<void>;
  startGuest: () => void;
  exitGuest: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshUser: () => void;
  setNeedsReauth: (v: boolean) => void;
  reauthenticate: () => Promise<void>;
}

const tick = () => new Promise((r) => setTimeout(r, 50));

const SessionContext = createContext<SessionValue | null>(null);
const ONBOARDING_KEY = 'spendy.onboardingSeen';

function toProfile(u: User): UserProfile {
  return { uid: u.uid, displayName: u.displayName, email: u.email, photoURL: u.photoURL, provider: authService.providerOf(u) };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [onboardingSeen, setOnboardingSeen] = useState(false);
  const [needsReauth, setNeedsReauth] = useState(false);
  const cloudAvailable = isFirebaseConfigured();

  useEffect(() => {
    let unsub: (() => void) | undefined;
    (async () => {
      // Guest sessions never survive an app restart: remove leftovers first.
      await wipeScope({ kind: 'guest' }).catch((e) => logger.warn('session', 'Guest cleanup failed', e));
      setOnboardingSeen((await AsyncStorage.getItem(ONBOARDING_KEY).catch(() => null)) === '1');
      if (!cloudAvailable) {
        setStatus('signedOut');
        return;
      }
      try {
        // Firebase restores a previously signed-in user from secure storage, even offline.
        // A brand-new sign-in always needs the network, so offline access cannot bypass auth.
        unsub = onAuthStateChanged(firebaseAuth(), (u) => {
          setStatus((prev) => {
            if (u) return 'user';
            return prev === 'guest' ? 'guest' : 'signedOut';
          });
          setUser(u ? toProfile(u) : null);
          if (u) {
            setNeedsReauth(false);
            // Keep users/{uid} present even if the write at sign-in happened offline (best effort).
            authService.ensureUserProfile(u).catch(() => undefined);
          }
        });
      } catch (e) {
        logger.error('session', 'Auth initialisation failed', e);
        setStatus('signedOut');
      }
    })();
    return () => unsub?.();
  }, [cloudAvailable]);

  const markOnboardingSeen = useCallback(async () => {
    setOnboardingSeen(true);
    await AsyncStorage.setItem(ONBOARDING_KEY, '1').catch(() => undefined);
  }, []);

  const startGuest = useCallback(() => setStatus('guest'), []);

  const exitGuest = useCallback(async () => {
    setStatus('loading'); // unmount data screens before wiping
    await tick();
    await wipeScope({ kind: 'guest' });
    setStatus('signedOut');
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (status === 'guest') await exitGuest();
    await authService.signInWithGoogle(); // onAuthStateChanged updates state
  }, [status, exitGuest]);

  const signInWithApple = useCallback(async () => {
    if (status === 'guest') await exitGuest();
    await authService.signInWithApple();
  }, [status, exitGuest]);

  const signOut = useCallback(async () => {
    const uid = user?.uid;
    setStatus('loading'); // unmount data screens before wiping
    await tick();
    try {
      // Security policy: signing out removes this account's cached financial data from the device.
      if (uid) await wipeScope({ kind: 'user', uid });
    } finally {
      await authService.signOutEverywhere().catch((e) => logger.warn('session', 'Sign-out error', e));
      setStatus('signedOut');
      setUser(null);
    }
  }, [user?.uid]);

  const deleteAccount = useCallback(async () => {
    const uid = user?.uid;
    await authService.deleteAccount(); // throws before anything is removed locally if it fails
    setStatus('loading');
    await tick();
    if (uid) await wipeScope({ kind: 'user', uid });
    setStatus('signedOut');
    setUser(null);
  }, [user?.uid]);

  const refreshUser = useCallback(() => {
    const u = cloudAvailable ? firebaseAuth().currentUser : null;
    if (u) setUser(toProfile(u));
  }, [cloudAvailable]);

  const reauthenticate = useCallback(async () => {
    await authService.reauthenticate();
    setNeedsReauth(false);
  }, []);

  const scope = useMemo<DataScope | null>(() => {
    if (status === 'guest') return { kind: 'guest' };
    if (status === 'user' && user) return { kind: 'user', uid: user.uid };
    return null;
  }, [status, user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const value: SessionValue = {
    status,
    user,
    scope,
    cloudAvailable,
    onboardingSeen,
    needsReauth,
    markOnboardingSeen,
    startGuest,
    exitGuest,
    signInWithGoogle,
    signInWithApple,
    signOut,
    deleteAccount,
    refreshUser,
    setNeedsReauth,
    reauthenticate,
  };
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
