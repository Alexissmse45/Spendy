import type { ConflictWinner, EntityName, LocalDoc, LocalStore, OutboxEntry, RemoteDoc } from '@/services/synchronization/types';

/** In-memory LocalStore used by sync tests (mirrors LocalDatabase semantics). */
export class FakeLocal implements LocalStore {
  records = new Map<string, LocalDoc & { status: string }>();
  outbox = new Map<string, OutboxEntry>();
  cursors = new Map<string, string | null>();
  conflicts: { winner: ConflictWinner; id: string }[] = [];

  k(e: EntityName, id: string) {
    return `${e}/${id}`;
  }
  /** Simulates a user edit: save locally first, then queue. */
  edit(entity: EntityName, id: string, data: Record<string, unknown>, updatedAt: number) {
    const prev = this.records.get(this.k(entity, id));
    this.records.set(this.k(entity, id), { id, data, updatedAt, deletedAt: null, syncVersion: prev?.syncVersion ?? 0, status: 'pending' });
    const ob = this.outbox.get(this.k(entity, id));
    this.outbox.set(this.k(entity, id), { entity, id, rev: (ob?.rev ?? 0) + 1, attempts: 0, nextAttemptAt: 0 });
  }
  async listDueOutbox(now: number) {
    return [...this.outbox.values()].filter((o) => o.nextAttemptAt <= now);
  }
  async getForPush(entity: EntityName, id: string) {
    const r = this.records.get(this.k(entity, id));
    if (!r) return null;
    const { status: _s, ...doc } = r;
    return doc;
  }
  async markSynced(entity: EntityName, id: string, rev: number, syncVersion: number) {
    const r = this.records.get(this.k(entity, id))!;
    r.syncVersion = syncVersion;
    if (this.outbox.get(this.k(entity, id))?.rev === rev) {
      this.outbox.delete(this.k(entity, id));
      r.status = 'synced';
    }
  }
  async markFailed(entity: EntityName, id: string, rev: number, attempts: number, nextAttemptAt: number) {
    const o = this.outbox.get(this.k(entity, id));
    if (o && o.rev === rev) Object.assign(o, { attempts, nextAttemptAt });
    this.records.get(this.k(entity, id))!.status = 'failed';
  }
  async dropOutbox(entity: EntityName, id: string) {
    this.outbox.delete(this.k(entity, id));
  }
  async isPending(entity: EntityName, id: string) {
    return this.outbox.has(this.k(entity, id));
  }
  async localVersion(entity: EntityName, id: string) {
    return this.records.get(this.k(entity, id))?.syncVersion ?? null;
  }
  async applyRemote(entity: EntityName, doc: RemoteDoc) {
    this.records.set(this.k(entity, doc.id), { ...doc, status: 'synced' });
    this.outbox.delete(this.k(entity, doc.id));
  }
  async recordConflict(_e: EntityName, id: string, winner: ConflictWinner) {
    this.conflicts.push({ winner, id });
  }
  async getCursor(e: EntityName) {
    return this.cursors.get(e) ?? null;
  }
  async setCursor(e: EntityName, c: string | null) {
    this.cursors.set(e, c);
  }
}
