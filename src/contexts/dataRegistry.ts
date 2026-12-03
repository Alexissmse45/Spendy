import type { SQLiteDatabase } from 'expo-sqlite';
import { destroyScopedDatabase, type DataScope } from '@/database/sqlite/connection';
import { deleteAllLocalImages } from '@/services/cloudinary/imagePicker';
import { removePin } from '@/services/security/appLock';
import { cancelAllNotifications } from '@/services/notifications/notifications';

/**
 * Tracks the currently open database so the session layer can close and wipe
 * it during sign-out / guest exit / account deletion without racing the
 * DataProvider's own lifecycle.
 */
let active: { scope: DataScope; db: SQLiteDatabase } | null = null;

export function registerOpenDatabase(scope: DataScope, db: SQLiteDatabase) {
  active = { scope, db };
}

let closing: Promise<void> | null = null;

/** Called by DataProvider on unmount: closes the handle unless a wipe already did. */
export function releaseDatabase(db: SQLiteDatabase) {
  if (active?.db !== db) return;
  active = null;
  closing = db.closeAsync().catch(() => undefined);
}

export function scopeKey(scope: DataScope): string {
  return scope.kind === 'guest' ? 'guest' : `u_${scope.uid}`;
}

/** Deletes everything this device holds for a scope: DB (+ key), receipt files, lock PIN, notifications. */
export async function wipeScope(scope: DataScope): Promise<void> {
  const handle = active && JSON.stringify(active.scope) === JSON.stringify(scope) ? active.db : null;
  if (handle) active = null;
  else if (closing) await closing;
  await cancelAllNotifications();
  await destroyScopedDatabase(scope, handle);
  deleteAllLocalImages(scopeKey(scope));
  await removePin(scopeKey(scope)).catch(() => undefined);
}

export async function pendingChangesFor(scope: DataScope): Promise<number> {
  if (!active || JSON.stringify(active.scope) !== JSON.stringify(scope)) return 0;
  try {
    const row = await active.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sync_outbox');
    return row?.n ?? 0;
  } catch {
    return 0;
  }
}
