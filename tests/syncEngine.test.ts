import { SyncEngine, backoffMs, resolveCommit } from '@/services/synchronization/syncEngine';
import type { CommitDecision, EntityName, RemoteDoc, RemoteStore } from '@/services/synchronization/types';
import { FakeLocal } from './fakes/fakeLocal';

/* ------------------------------------------------------------------ fakes */

class FakeRemote implements RemoteStore {
  docs = new Map<string, RemoteDoc & { serverTs: number }>();
  writes = 0;
  offline = false;
  authExpired = false;
  private clock = 0;

  key(e: EntityName, id: string) {
    return `${e}/${id}`;
  }
  async commit(entity: EntityName, id: string, decide: (c: RemoteDoc | null) => CommitDecision) {
    if (this.offline) throw Object.assign(new Error('Network request failed'), { code: 'unavailable' });
    if (this.authExpired) throw Object.assign(new Error('expired'), { code: 'auth/user-token-expired' });
    const current = this.docs.get(this.key(entity, id)) ?? null;
    const d = decide(current);
    if (d.action === 'skip') return { current, written: null };
    this.writes++;
    const stored = { ...d.doc, serverTs: ++this.clock };
    this.docs.set(this.key(entity, id), stored);
    return { current, written: d.doc };
  }
  async pull(entity: EntityName, cursor: string | null) {
    if (this.offline) throw Object.assign(new Error('Network request failed'), { code: 'unavailable' });
    const after = cursor ? Number(cursor) : 0;
    const docs = [...this.docs.entries()]
      .filter(([k, v]) => k.startsWith(`${entity}/`) && v.serverTs > after)
      .map(([, v]) => v)
      .sort((a, b) => a.serverTs - b.serverTs);
    return { docs, cursor: docs.length ? String(docs[docs.length - 1].serverTs) : cursor };
  }
  /** Simulates another device writing. */
  externalWrite(entity: EntityName, doc: RemoteDoc) {
    this.docs.set(this.key(entity, doc.id), { ...doc, serverTs: ++this.clock });
  }
}

const doc = (id: string, syncVersion: number, updatedAt: number, data: Record<string, unknown> = {}): RemoteDoc => ({ id, data, syncVersion, updatedAt, deletedAt: null });

/* ------------------------------------------------------------------ tests */

describe('resolveCommit', () => {
  it('writes when there is no remote copy', () => {
    expect(resolveCommit(doc('a', 0, 10), null)).toEqual({ decision: { action: 'write', doc: doc('a', 1, 10) }, conflict: null });
  });
  it('writes version+1 when based on the latest remote version', () => {
    const r = resolveCommit(doc('a', 3, 10), doc('a', 3, 5));
    expect(r.decision).toEqual({ action: 'write', doc: doc('a', 4, 10) });
    expect(r.conflict).toBeNull();
  });
  it('never lets an older local edit overwrite a newer remote edit', () => {
    const r = resolveCommit(doc('a', 1, 100), doc('a', 2, 200));
    expect(r).toEqual({ decision: { action: 'skip' }, conflict: 'remote' });
  });
  it('lets a newer local edit win a concurrent conflict', () => {
    const r = resolveCommit(doc('a', 1, 300), doc('a', 2, 200));
    expect(r.decision).toEqual({ action: 'write', doc: doc('a', 3, 300) });
    expect(r.conflict).toBe('local');
  });
  it('backs off exponentially with a cap', () => {
    expect(backoffMs(1)).toBe(5000);
    expect(backoffMs(2)).toBe(10000);
    expect(backoffMs(50)).toBe(15 * 60_000);
  });
});

describe('SyncEngine', () => {
  let local: FakeLocal;
  let remote: FakeRemote;
  let now = 1_000;
  let engine: SyncEngine;
  beforeEach(() => {
    local = new FakeLocal();
    remote = new FakeRemote();
    now = 1_000;
    engine = new SyncEngine(local, remote, () => now);
  });

  it('pushes records created offline once connectivity returns', async () => {
    remote.offline = true;
    local.edit('transactions', 't1', { amountMinor: 15000 }, 1);
    let report = await engine.run();
    expect(report.stoppedReason).toBe('offline');
    expect(local.records.get('transactions/t1')!.status).toBe('failed');
    expect(local.outbox.size).toBe(1);

    remote.offline = false;
    now += 60_000; // past backoff
    report = await engine.run();
    expect(report.pushed).toBe(1);
    expect(local.outbox.size).toBe(0);
    expect(local.records.get('transactions/t1')!.status).toBe('synced');
    expect(remote.docs.get('transactions/t1')!.syncVersion).toBe(1);
  });

  it('is idempotent: re-running and concurrent runs never duplicate writes', async () => {
    local.edit('transactions', 't1', { amountMinor: 1 }, 1);
    await Promise.all([engine.run(), engine.run(), engine.run()]);
    await engine.run();
    expect(remote.writes).toBe(1);
    expect(remote.docs.size).toBe(1);
  });

  it('respects backoff unless forced', async () => {
    remote.offline = true;
    local.edit('transactions', 't1', {}, 1);
    await engine.run();
    remote.offline = false;
    const r1 = await engine.run();
    expect(r1.pushed).toBe(0); // still backing off
    const r2 = await engine.run({ force: true });
    expect(r2.pushed).toBe(1);
  });

  it('syncs edits and deletes (tombstones) after an initial sync', async () => {
    local.edit('transactions', 't1', { amountMinor: 1 }, 1);
    await engine.run();
    local.edit('transactions', 't1', { amountMinor: 2 }, 2);
    local.records.get('transactions/t1')!.deletedAt = 3;
    await engine.run();
    const r = remote.docs.get('transactions/t1')!;
    expect(r.syncVersion).toBe(2);
    expect(r.deletedAt).toBe(3);
  });

  it('pulls changes from other devices', async () => {
    remote.externalWrite('budgets', doc('b1', 1, 50, { amountMinor: 500 }));
    const report = await engine.run();
    expect(report.pulled).toBe(1);
    expect(local.records.get('budgets/b1')!.data).toEqual({ amountMinor: 500 });
    // second run: nothing new
    expect((await engine.run()).pulled).toBe(0);
  });

  it('keeps the newer remote edit and records a conflict', async () => {
    local.edit('transactions', 't1', { amountMinor: 1 }, 10);
    await engine.run();
    // Device B edits later
    remote.externalWrite('transactions', doc('t1', 2, 500, { amountMinor: 999 }));
    // This device edits offline with an OLDER clock
    local.edit('transactions', 't1', { amountMinor: 5 }, 100);
    const report = await engine.run();
    expect(report.conflicts).toBe(1);
    expect(local.conflicts[0]).toEqual({ winner: 'remote', id: 't1' });
    expect(remote.docs.get('transactions/t1')!.data).toEqual({ amountMinor: 999 });
    expect(local.records.get('transactions/t1')!.data).toEqual({ amountMinor: 999 });
    expect(local.outbox.size).toBe(0);
  });

  it('stops and reports when the session has expired', async () => {
    remote.authExpired = true;
    local.edit('transactions', 't1', {}, 1);
    const report = await engine.run();
    expect(report.stoppedReason).toBe('auth');
    expect(local.outbox.size).toBe(1); // nothing lost
  });

  it('does not clear an entry edited again while it was being pushed', async () => {
    local.edit('transactions', 't1', { v: 1 }, 1);
    const origCommit = remote.commit.bind(remote);
    remote.commit = async (e, id, decide) => {
      const res = await origCommit(e, id, decide);
      local.edit('transactions', 't1', { v: 2 }, 2); // user edits mid-flight
      return res;
    };
    await engine.run();
    expect(local.outbox.size).toBe(1);
    expect(local.records.get('transactions/t1')!.syncVersion).toBe(1);
    remote.commit = origCommit;
    await engine.run();
    expect(remote.docs.get('transactions/t1')!.data).toEqual({ v: 2 });
    expect(remote.docs.get('transactions/t1')!.syncVersion).toBe(2);
    expect(local.conflicts).toHaveLength(0);
  });
});

describe('SyncEngine error handling', () => {
  it('reports unexpected pull errors instead of throwing, keeping data queued', async () => {
    const local = new FakeLocal();
    const remote = new FakeRemote();
    remote.pull = async () => {
      throw Object.assign(new Error('Missing or insufficient permissions'), { code: 'permission-denied' });
    };
    local.edit('transactions', 't1', {}, 1);
    const engine = new SyncEngine(local, remote, () => 1000);
    const report = await engine.run();
    expect(report.pushed).toBe(1);
    expect(report.stoppedReason).toBe('error');
  });
});
