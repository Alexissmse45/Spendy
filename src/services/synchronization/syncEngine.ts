import { isAuthExpiredError, isNetworkError } from '@/utils/errors';
import { logger } from '@/utils/logger';
import { SYNC_ENTITIES, type CommitDecision, type ConflictWinner, type LocalDoc, type LocalStore, type RemoteDoc, type RemoteStore, type SyncReport } from './types';

/**
 * Conflict policy (documented in docs/21-offline-sync.md):
 *
 * Every record carries `syncVersion` — the server version the local edit was based on.
 *  - Remote missing, or remote.syncVersion <= base   → no concurrent change: write local, version+1.
 *  - Remote.syncVersion  > base (someone else wrote) → conflict:
 *      newer `updatedAt` wins (last-writer-wins); ties go to the server copy.
 *      The losing copy is stored in the local `sync_conflicts` table and the user is notified,
 *      so an older edit never silently replaces a newer one and nothing is lost.
 */
export function resolveCommit(local: LocalDoc, remote: RemoteDoc | null): { decision: CommitDecision; conflict: ConflictWinner | null } {
  if (!remote || remote.syncVersion <= local.syncVersion) {
    const base = Math.max(local.syncVersion, remote?.syncVersion ?? 0);
    return { decision: { action: 'write', doc: { ...local, syncVersion: base + 1 } }, conflict: null };
  }
  if (local.updatedAt > remote.updatedAt) {
    return { decision: { action: 'write', doc: { ...local, syncVersion: remote.syncVersion + 1 } }, conflict: 'local' };
  }
  return { decision: { action: 'skip' }, conflict: 'remote' };
}

export function backoffMs(attempts: number): number {
  return Math.min(5_000 * 2 ** Math.max(0, attempts - 1), 15 * 60_000);
}

export class AuthExpiredSyncError extends Error {
  constructor() {
    super('Session expired during sync');
    this.name = 'AuthExpiredSyncError';
  }
}

export class SyncEngine {
  private running: Promise<SyncReport> | null = null;

  constructor(
    private local: LocalStore,
    private remote: RemoteStore,
    private now: () => number = Date.now,
  ) {}

  /** Runs one push+pull cycle. Concurrent calls share the same run (no double pushes). */
  run(opts: { force?: boolean } = {}): Promise<SyncReport> {
    if (!this.running) {
      this.running = this.cycle(!!opts.force).finally(() => {
        this.running = null;
      });
    }
    return this.running;
  }

  private async cycle(force: boolean): Promise<SyncReport> {
    const report: SyncReport = { pushed: 0, pulled: 0, failed: 0, conflicts: 0, stoppedReason: null };
    try {
      await this.push(report, force);
      if (report.stoppedReason) return report;
      await this.pull(report);
      report.stoppedReason = 'done';
    } catch (e) {
      if (e instanceof AuthExpiredSyncError || isAuthExpiredError(e)) report.stoppedReason = 'auth';
      else if (isNetworkError(e)) report.stoppedReason = 'offline';
      else {
        // e.g. permission-denied from rules: keep everything queued, report, retry later.
        logger.warn('sync', 'Sync cycle stopped', e);
        report.stoppedReason = 'error';
      }
    }
    return report;
  }

  private async push(report: SyncReport, force: boolean) {
    const entries = await this.local.listDueOutbox(force ? Number.MAX_SAFE_INTEGER : this.now());
    for (const entry of entries) {
      const local = await this.local.getForPush(entry.entity, entry.id);
      if (!local) {
        await this.local.dropOutbox(entry.entity, entry.id);
        continue;
      }
      try {
        let conflict: ConflictWinner | null = null;
        const { current, written } = await this.remote.commit(entry.entity, entry.id, (cur) => {
          const r = resolveCommit(local, cur);
          conflict = r.conflict;
          return r.decision;
        });
        if (conflict && current) {
          report.conflicts++;
          await this.local.recordConflict(entry.entity, entry.id, conflict, local, current);
        }
        if (written) {
          await this.local.markSynced(entry.entity, entry.id, entry.rev, written.syncVersion);
          report.pushed++;
        } else if (current) {
          await this.local.applyRemote(entry.entity, current);
        }
      } catch (e) {
        if (isAuthExpiredError(e)) throw new AuthExpiredSyncError();
        const attempts = entry.attempts + 1;
        await this.local.markFailed(entry.entity, entry.id, entry.rev, attempts, this.now() + backoffMs(attempts), e instanceof Error ? e.message : 'unknown');
        report.failed++;
        if (isNetworkError(e)) {
          report.stoppedReason = 'offline';
          return;
        }
        logger.warn('sync', `Push failed for ${entry.entity}`, e);
      }
    }
  }

  private async pull(report: SyncReport) {
    for (const entity of SYNC_ENTITIES) {
      let cursor = await this.local.getCursor(entity);
      // Page until the server has nothing newer.
      for (let page = 0; page < 50; page++) {
        const res = await this.remote.pull(entity, cursor);
        for (const doc of res.docs) {
          // Records with unsent local edits are resolved by the next push (conflict policy above).
          if (await this.local.isPending(entity, doc.id)) continue;
          const v = await this.local.localVersion(entity, doc.id);
          if (v == null || doc.syncVersion > v) {
            await this.local.applyRemote(entity, doc);
            report.pulled++;
          }
        }
        if (res.cursor === cursor || res.docs.length === 0) break;
        cursor = res.cursor;
        await this.local.setCursor(entity, cursor);
      }
    }
  }
}
