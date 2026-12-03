export const SYNC_ENTITIES = ['categories', 'paymentMethods', 'transactions', 'budgets', 'scheduledExpenses', 'financialSettings'] as const;
export type EntityName = (typeof SYNC_ENTITIES)[number];

/** A record as stored in Firestore (minus server-managed fields). */
export interface RemoteDoc {
  id: string;
  /** Business fields in Firestore shape (camelCase, includes deletedAt/updatedAt). */
  data: Record<string, unknown>;
  syncVersion: number;
  updatedAt: number;
  deletedAt: number | null;
}

/** The local version of a record ready to be pushed. `syncVersion` is the base version it was edited from. */
export type LocalDoc = RemoteDoc;

export interface OutboxEntry {
  entity: EntityName;
  id: string;
  rev: number;
  attempts: number;
  nextAttemptAt: number;
}

export type CommitDecision = { action: 'write'; doc: RemoteDoc } | { action: 'skip' };

export interface RemoteStore {
  /** Atomically read the current document, call `decide`, and write if asked. Returns what was read. */
  commit(entity: EntityName, id: string, decide: (current: RemoteDoc | null) => CommitDecision): Promise<{ current: RemoteDoc | null; written: RemoteDoc | null }>;
  /** Fetch documents changed since the opaque cursor. */
  pull(entity: EntityName, cursor: string | null): Promise<{ docs: RemoteDoc[]; cursor: string | null }>;
}

export type ConflictWinner = 'local' | 'remote';

export interface LocalStore {
  listDueOutbox(now: number): Promise<OutboxEntry[]>;
  getForPush(entity: EntityName, id: string): Promise<LocalDoc | null>;
  /** Mark pushed. Removes the outbox entry only if `rev` is still current. */
  markSynced(entity: EntityName, id: string, rev: number, syncVersion: number): Promise<void>;
  markFailed(entity: EntityName, id: string, rev: number, attempts: number, nextAttemptAt: number, error: string): Promise<void>;
  dropOutbox(entity: EntityName, id: string): Promise<void>;
  isPending(entity: EntityName, id: string): Promise<boolean>;
  localVersion(entity: EntityName, id: string): Promise<number | null>;
  /** Write a server version locally and mark it synced (clears any outbox entry). */
  applyRemote(entity: EntityName, doc: RemoteDoc): Promise<void>;
  recordConflict(entity: EntityName, id: string, winner: ConflictWinner, local: LocalDoc, remote: RemoteDoc): Promise<void>;
  getCursor(entity: EntityName): Promise<string | null>;
  setCursor(entity: EntityName, cursor: string | null): Promise<void>;
}

export interface SyncReport {
  pushed: number;
  pulled: number;
  failed: number;
  conflicts: number;
  stoppedReason: 'done' | 'offline' | 'auth' | 'error' | null;
}
