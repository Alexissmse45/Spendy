import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { getLockConfig, type LockConfig } from '@/services/security/appLock';

/** Locks the app after it has been in the background for this long. */
const RELOCK_AFTER_MS = 60_000;

interface LockValue {
  locked: boolean;
  config: LockConfig;
  unlock: () => void;
  refreshConfig: () => Promise<LockConfig>;
}

const LockContext = createContext<LockValue | null>(null);

export function LockProvider({ scopeKey, children }: { scopeKey: string; children: React.ReactNode }) {
  const [config, setConfig] = useState<LockConfig>({ pinEnabled: false, biometricsEnabled: false });
  const [locked, setLocked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const backgroundAt = useRef<number | null>(null);

  const refreshConfig = useCallback(async (): Promise<LockConfig> => {
    const c = await getLockConfig(scopeKey).catch(() => ({ pinEnabled: false, biometricsEnabled: false }));
    setConfig(c);
    return c;
  }, [scopeKey]);

  useEffect(() => {
    // Reads the keystore asynchronously; state updates happen in the promise callback.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshConfig().then((c) => {
      setLocked(c.pinEnabled); // lock on cold start when a PIN is set
      setLoaded(true);
    });
  }, [refreshConfig]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background' || st === 'inactive') {
        backgroundAt.current ??= Date.now();
      } else if (st === 'active') {
        const since = backgroundAt.current;
        backgroundAt.current = null;
        if (config.pinEnabled && since && Date.now() - since > RELOCK_AFTER_MS) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [config.pinEnabled]);

  const unlock = useCallback(() => setLocked(false), []);

  if (!loaded) return null;
  return <LockContext.Provider value={{ locked, config, unlock, refreshConfig }}>{children}</LockContext.Provider>;
}

export function useLock(): LockValue {
  const ctx = useContext(LockContext);
  if (!ctx) throw new Error('useLock must be used inside LockProvider');
  return ctx;
}
