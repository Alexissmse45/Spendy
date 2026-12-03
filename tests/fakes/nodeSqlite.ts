/**
 * Minimal adapter exposing the subset of expo-sqlite's async API that Spendy
 * uses, backed by Node's built-in SQLite (node:sqlite). Lets the real
 * migrations, LocalDatabase and domain actions run in Jest against a real
 * SQL engine (constraints, ON CONFLICT, transactions).
 */
// eslint-disable-next-line import/no-unresolved
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

type Params = unknown[];

function flat(params: Params): any[] {
  if (params.length === 1 && Array.isArray(params[0])) return params[0] as any[];
  return params as any[];
}

export function openTestDatabase(): SQLiteDatabase {
  const db = new DatabaseSync(':memory:');
  const api = {
    async execAsync(sql: string) {
      db.exec(sql);
    },
    async runAsync(sql: string, ...params: Params) {
      const r = db.prepare(sql).run(...flat(params));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getAllAsync(sql: string, ...params: Params) {
      return db.prepare(sql).all(...flat(params));
    },
    async getFirstAsync(sql: string, ...params: Params) {
      return db.prepare(sql).get(...flat(params)) ?? null;
    },
    async withTransactionAsync(fn: () => Promise<void>) {
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    async closeAsync() {
      db.close();
    },
  };
  return api as unknown as SQLiteDatabase;
}
