import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES, DEFAULT_PAYMENT_METHODS } from '@/constants/defaults';
import {
  CategoriesDef,
  ENTITY_DEFS,
  FinancialSettingsDef,
  PaymentMethodsDef,
  recordToRemoteData,
  recordToRow,
  remoteDataToRecord,
  rowToRecord,
  type EntityDef,
} from '@/database/entities';
import type { ConflictWinner, EntityName, LocalDoc, LocalStore, OutboxEntry, RemoteDoc } from '@/services/synchronization/types';
import { FINANCIAL_SETTINGS_ID, type Category, type FinancialSettings, type PaymentMethod, type SyncedRecord } from '@/types/models';
import { DEFAULT_CURRENCY } from '@/utils/money';

type Row = Record<string, any>;

export interface ConflictNotice {
  id: number;
  entity: EntityName;
  entityId: string;
  winner: ConflictWinner;
  local: Record<string, unknown>;
  remote: Record<string, unknown>;
  detectedAt: number;
}

/**
 * All SQLite access goes through this class. Writes are "local first": the
 * record is saved and (for signed-in users) an outbox entry is queued inside
 * the same transaction, so a crash can never leave a change unqueued.
 */
export class LocalDatabase implements LocalStore {
  constructor(
    readonly db: SQLiteDatabase,
    /** false in guest mode: nothing is ever queued for the cloud. */
    readonly syncEnabled: boolean,
  ) {}

  /* ------------------------------------------------------------ reads */

  async list<T extends SyncedRecord>(def: EntityDef<T>, opts: { includeDeleted?: boolean; orderBy?: string } = {}): Promise<T[]> {
    const where = opts.includeDeleted ? '' : 'WHERE deleted_at IS NULL';
    const order = opts.orderBy ? `ORDER BY ${opts.orderBy}` : '';
    const rows = await this.db.getAllAsync<Row>(`SELECT * FROM ${def.table} ${where} ${order}`);
    return rows.map((r) => rowToRecord(def, r));
  }

  async get<T extends SyncedRecord>(def: EntityDef<T>, id: string): Promise<T | null> {
    const row = await this.db.getFirstAsync<Row>(`SELECT * FROM ${def.table} WHERE id = ?`, id);
    return row ? rowToRecord(def, row) : null;
  }

  /* ------------------------------------------------------------ writes */

  private async upsertRow<T extends SyncedRecord>(def: EntityDef<T>, rec: T) {
    const row = recordToRow(def, rec);
    const cols = Object.keys(row);
    const placeholders = cols.map(() => '?').join(', ');
    const updates = cols.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ');
    await this.db.runAsync(
      `INSERT INTO ${def.table} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${updates}`,
      ...(cols.map((c) => row[c]) as any[]),
    );
  }

  private async enqueue(entity: EntityName, id: string) {
    if (!this.syncEnabled) return;
    await this.db.runAsync(
      `INSERT INTO sync_outbox (entity, entity_id, rev, attempts, next_attempt_at, created_at) VALUES (?, ?, 1, 0, 0, ?)
       ON CONFLICT(entity, entity_id) DO UPDATE SET rev = rev + 1, attempts = 0, next_attempt_at = 0, last_error = NULL`,
      entity,
      id,
      Date.now(),
    );
  }

  /**
   * Create or update a record locally and queue it for sync.
   * `patch` is merged over the existing record (if any).
   */
  async save<T extends SyncedRecord>(def: EntityDef<T>, id: string, patch: Partial<T>, opts: { create?: Omit<T, keyof SyncedRecord> } = {}): Promise<T> {
    let result!: T;
    await this.tx(async () => {
      const existing = await this.get(def, id);
      const now = Date.now();
      if (!existing && !opts.create) throw new Error(`Record ${def.name}/${id} not found`);
      const base = existing ?? ({ ...opts.create, id, createdAt: now, deletedAt: null, syncVersion: 0 } as unknown as T);
      result = {
        ...base,
        ...patch,
        id,
        updatedAt: Math.max(now, (existing?.updatedAt ?? 0) + 1),
        syncStatus: this.syncEnabled ? 'pending' : 'synced',
      } as T;
      await this.upsertRow(def, result);
      await this.enqueue(def.name, id);
    });
    return result;
  }

  /** Insert only if the id does not exist yet. Returns false when it already existed (idempotency guard). */
  async insertIfAbsent<T extends SyncedRecord>(def: EntityDef<T>, id: string, data: Omit<T, keyof SyncedRecord>): Promise<boolean> {
    let inserted = false;
    await this.tx(async () => {
      const existing = await this.db.getFirstAsync<Row>(`SELECT id FROM ${def.table} WHERE id = ?`, id);
      if (existing) return;
      const now = Date.now();
      const rec = { ...data, id, createdAt: now, updatedAt: now, deletedAt: null, syncVersion: 0, syncStatus: this.syncEnabled ? 'pending' : 'synced' } as unknown as T;
      await this.upsertRow(def, rec);
      await this.enqueue(def.name, id);
      inserted = true;
    });
    return inserted;
  }

  /** Soft delete (tombstone) so the deletion syncs to other devices. */
  async softDelete<T extends SyncedRecord>(def: EntityDef<T>, id: string): Promise<void> {
    await this.save(def, id, { deletedAt: Date.now() } as Partial<T>);
  }

  private depth = 0;

  /** Transaction helper that tolerates nesting (inner calls join the outer transaction). */
  private async tx(fn: () => Promise<void>): Promise<void> {
    if (this.depth > 0) return fn();
    this.depth++;
    try {
      await this.db.withTransactionAsync(fn);
    } finally {
      this.depth--;
    }
  }

  /** Run several writes atomically. */
  async transaction(fn: () => Promise<void>): Promise<void> {
    await this.tx(fn);
  }

  /* ------------------------------------------------------------ seeding */

  async seedDefaults(): Promise<void> {
    for (const cat of [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES]) {
      await this.insertIfAbsent<Category>(CategoriesDef, cat.id, { name: cat.name, type: cat.type, icon: cat.icon, color: cat.color, isDefault: true });
    }
    for (const pm of DEFAULT_PAYMENT_METHODS) {
      await this.insertIfAbsent<PaymentMethod>(PaymentMethodsDef, pm.id, { name: pm.name, icon: pm.icon, isDefault: true });
    }
    await this.insertIfAbsent<FinancialSettings>(FinancialSettingsDef, FINANCIAL_SETTINGS_ID, {
      monthlySalaryMinor: null,
      additionalIncomeMinor: null,
      startingBalanceMinor: null,
      savingsGoalMinor: null,
      monthlyBudgetMinor: null,
      currency: DEFAULT_CURRENCY,
      privacySettings: { hideBalances: false, protectFinancialOverview: false },
    });
  }

  /* ------------------------------------------------------------ device-local settings */

  async getSetting<T>(key: string, fallback: T): Promise<T> {
    const row = await this.db.getFirstAsync<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', key);
    if (!row) return fallback;
    try {
      return JSON.parse(row.value) as T;
    } catch {
      return fallback;
    }
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    await this.db.runAsync('INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
  }

  /* ------------------------------------------------------------ budget alert + notification bookkeeping */

  async markBudgetAlertSent(budgetId: string, month: string, threshold: number): Promise<boolean> {
    const r = await this.db.runAsync('INSERT OR IGNORE INTO budget_alerts (budget_id, month, threshold) VALUES (?, ?, ?)', budgetId, month, threshold);
    return r.changes > 0;
  }

  async notificationIdsFor(entityId: string): Promise<string[]> {
    const rows = await this.db.getAllAsync<{ notification_id: string }>('SELECT notification_id FROM notification_map WHERE entity_id = ?', entityId);
    return rows.map((r) => r.notification_id);
  }

  async setNotificationIds(entityId: string, ids: string[]): Promise<void> {
    await this.tx(async () => {
      await this.db.runAsync('DELETE FROM notification_map WHERE entity_id = ?', entityId);
      for (const id of ids) await this.db.runAsync('INSERT OR IGNORE INTO notification_map (entity_id, notification_id) VALUES (?, ?)', entityId, id);
    });
  }

  /* ------------------------------------------------------------ sync status */

  async pendingCount(): Promise<{ pending: number; failed: number }> {
    if (!this.syncEnabled) return { pending: 0, failed: 0 };
    const row = await this.db.getFirstAsync<{ pending: number; failed: number }>(
      'SELECT COUNT(*) AS pending, SUM(CASE WHEN attempts > 0 THEN 1 ELSE 0 END) AS failed FROM sync_outbox',
    );
    return { pending: row?.pending ?? 0, failed: row?.failed ?? 0 };
  }

  async listConflicts(): Promise<ConflictNotice[]> {
    const rows = await this.db.getAllAsync<Row>('SELECT * FROM sync_conflicts WHERE dismissed = 0 ORDER BY detected_at DESC LIMIT 50');
    return rows.map((r) => ({
      id: r.id,
      entity: r.entity,
      entityId: r.entity_id,
      winner: r.winner,
      local: JSON.parse(r.local_json),
      remote: JSON.parse(r.remote_json),
      detectedAt: r.detected_at,
    }));
  }

  async dismissConflict(id: number): Promise<void> {
    await this.db.runAsync('UPDATE sync_conflicts SET dismissed = 1 WHERE id = ?', id);
  }

  /* ------------------------------------------------------------ LocalStore (sync engine) */

  async listDueOutbox(now: number): Promise<OutboxEntry[]> {
    const rows = await this.db.getAllAsync<Row>('SELECT * FROM sync_outbox WHERE next_attempt_at <= ? ORDER BY created_at ASC LIMIT 200', now);
    return rows.map((r) => ({ entity: r.entity, id: r.entity_id, rev: r.rev, attempts: r.attempts, nextAttemptAt: r.next_attempt_at }));
  }

  async getForPush(entity: EntityName, id: string): Promise<LocalDoc | null> {
    const def = ENTITY_DEFS[entity];
    const rec = await this.get(def, id);
    if (!rec) return null;
    return { id, data: recordToRemoteData(def, rec), syncVersion: rec.syncVersion, updatedAt: rec.updatedAt, deletedAt: rec.deletedAt };
  }

  async markSynced(entity: EntityName, id: string, rev: number, syncVersion: number): Promise<void> {
    const def = ENTITY_DEFS[entity];
    await this.tx(async () => {
      const res = await this.db.runAsync('DELETE FROM sync_outbox WHERE entity = ? AND entity_id = ? AND rev = ?', entity, id, rev);
      const status = res.changes > 0 ? 'synced' : 'pending';
      await this.db.runAsync(`UPDATE ${def.table} SET sync_version = ?, sync_status = ? WHERE id = ?`, syncVersion, status, id);
    });
  }

  async markFailed(entity: EntityName, id: string, rev: number, attempts: number, nextAttemptAt: number, error: string): Promise<void> {
    const def = ENTITY_DEFS[entity];
    await this.db.runAsync(
      'UPDATE sync_outbox SET attempts = ?, next_attempt_at = ?, last_error = ? WHERE entity = ? AND entity_id = ? AND rev = ?',
      attempts,
      nextAttemptAt,
      error.slice(0, 200),
      entity,
      id,
      rev,
    );
    await this.db.runAsync(`UPDATE ${def.table} SET sync_status = 'failed' WHERE id = ?`, id);
  }

  async dropOutbox(entity: EntityName, id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM sync_outbox WHERE entity = ? AND entity_id = ?', entity, id);
  }

  async isPending(entity: EntityName, id: string): Promise<boolean> {
    const row = await this.db.getFirstAsync('SELECT 1 AS x FROM sync_outbox WHERE entity = ? AND entity_id = ?', entity, id);
    return !!row;
  }

  async localVersion(entity: EntityName, id: string): Promise<number | null> {
    const def = ENTITY_DEFS[entity];
    const row = await this.db.getFirstAsync<{ sync_version: number }>(`SELECT sync_version FROM ${def.table} WHERE id = ?`, id);
    return row ? row.sync_version : null;
  }

  async applyRemote(entity: EntityName, doc: RemoteDoc): Promise<void> {
    const def = ENTITY_DEFS[entity];
    await this.tx(async () => {
      const existing = await this.get(def, doc.id);
      const rec = remoteDataToRecord(def, doc.id, doc.data, doc.syncVersion, existing);
      await this.upsertRow(def, rec);
      await this.db.runAsync('DELETE FROM sync_outbox WHERE entity = ? AND entity_id = ?', entity, doc.id);
    });
  }

  async recordConflict(entity: EntityName, id: string, winner: ConflictWinner, local: LocalDoc, remote: RemoteDoc): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO sync_conflicts (entity, entity_id, winner, local_json, remote_json, detected_at) VALUES (?, ?, ?, ?, ?, ?)',
      entity,
      id,
      winner,
      JSON.stringify(local.data),
      JSON.stringify(remote.data),
      Date.now(),
    );
  }

  async getCursor(entity: EntityName): Promise<string | null> {
    const row = await this.db.getFirstAsync<{ value: string | null }>('SELECT value FROM sync_meta WHERE key = ?', `cursor:${entity}`);
    return row?.value ?? null;
  }

  async setCursor(entity: EntityName, cursor: string | null): Promise<void> {
    await this.db.runAsync('INSERT INTO sync_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', `cursor:${entity}`, cursor);
  }
}
