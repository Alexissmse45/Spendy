import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { MIGRATIONS } from '@/database/migrations';
import { logger } from '@/utils/logger';

/**
 * Each identity gets its own database file, so guest data and account data can
 * never mix, and signing out can wipe exactly one user's cache.
 */
export type DataScope = { kind: 'guest' } | { kind: 'user'; uid: string };

export function databaseName(scope: DataScope): string {
  if (scope.kind === 'guest') return 'spendy-guest.db';
  return `spendy-user-${scope.uid.replace(/[^A-Za-z0-9_-]/g, '')}.db`;
}

const keyName = (dbName: string) => `spendy.dbkey.${dbName.replace(/[^A-Za-z0-9._-]/g, '')}`;

async function getOrCreateKey(dbName: string): Promise<string> {
  const existing = await SecureStore.getItemAsync(keyName(dbName));
  if (existing) return existing;
  const bytes = Crypto.getRandomBytes(32);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(keyName(dbName), hex, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return hex;
}

/**
 * Applies the SQLCipher key when the binary includes SQLCipher (development and
 * production builds with the expo-sqlite `useSQLCipher` plugin option). Returns
 * whether the database is encrypted.
 */
async function applyEncryption(db: SQLite.SQLiteDatabase, dbName: string): Promise<boolean> {
  const key = await getOrCreateKey(dbName);
  // PRAGMA key must be the first statement. Hex keys avoid quoting issues.
  await db.execAsync(`PRAGMA key = "x'${key}'"`);
  const row = await db.getFirstAsync<{ cipher_version?: string }>('PRAGMA cipher_version');
  return Boolean(row && Object.values(row)[0]);
}

async function migrate(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[v]);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
    logger.info('db', `Migrated to schema v${v + 1}`);
  }
}

export interface OpenedDatabase {
  db: SQLite.SQLiteDatabase;
  name: string;
  encrypted: boolean;
}

export async function openScopedDatabase(scope: DataScope): Promise<OpenedDatabase> {
  const name = databaseName(scope);
  const open = async () => {
    const db = await SQLite.openDatabaseAsync(name);
    const encrypted = await applyEncryption(db, name);
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    await migrate(db);
    return { db, name, encrypted };
  };
  try {
    return await open();
  } catch (e) {
    // The only unrecoverable case is a database whose encryption key was lost
    // (e.g. Android keystore reset). Recreate it: account data is restored from
    // the cloud on the next sync; guest data is temporary by design.
    if (/not a database|file is encrypted|SQLITE_NOTADB/i.test(String((e as Error)?.message))) {
      logger.warn('db', 'Database unreadable with current key — recreating local cache', e);
      await SQLite.deleteDatabaseAsync(name).catch(() => undefined);
      return open();
    }
    throw e;
  }
}

/** Close and delete a scope's database and its key. Used for guest exit, sign-out and account deletion. */
export async function destroyScopedDatabase(scope: DataScope, handle?: SQLite.SQLiteDatabase | null): Promise<void> {
  const name = databaseName(scope);
  try {
    await handle?.closeAsync();
  } catch (e) {
    logger.warn('db', 'Close before delete failed', e);
  }
  try {
    await SQLite.deleteDatabaseAsync(name);
  } catch (e) {
    // Not existing is fine.
    logger.debug('db', 'Delete database skipped', e);
  }
  await SecureStore.deleteItemAsync(keyName(name)).catch(() => undefined);
}
