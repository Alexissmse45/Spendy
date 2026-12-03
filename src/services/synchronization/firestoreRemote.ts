import {
  Timestamp,
  collection,
  doc,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  type DocumentSnapshot,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { firestore } from '@/services/firebase/app';
import type { CommitDecision, EntityName, RemoteDoc, RemoteStore } from './types';

const PAGE = 300;

function toRemoteDoc(snap: DocumentSnapshot | QueryDocumentSnapshot): RemoteDoc {
  const raw = { ...(snap.data() as Record<string, unknown>) };
  const syncVersion = Number(raw.syncVersion ?? 0);
  delete raw.syncVersion;
  delete raw.serverUpdatedAt;
  return {
    id: snap.id,
    data: raw,
    syncVersion,
    updatedAt: Number(raw.updatedAt ?? 0),
    deletedAt: raw.deletedAt == null ? null : Number(raw.deletedAt),
  };
}

/**
 * Firestore implementation of the sync engine's RemoteStore.
 * Data lives under users/{uid}/{collection}/{id}; Security Rules restrict each
 * path to its owner and require syncVersion to increase by exactly one.
 */
export class FirestoreRemote implements RemoteStore {
  private db: Firestore;

  /** `db` is injectable so integration tests can run against the emulator. */
  constructor(
    private uid: string,
    db?: Firestore,
  ) {
    this.db = db ?? firestore();
  }

  private col(entity: EntityName) {
    return collection(this.db, 'users', this.uid, entity);
  }

  async commit(entity: EntityName, id: string, decide: (current: RemoteDoc | null) => CommitDecision) {
    const ref = doc(this.col(entity), id);
    return runTransaction(this.db, async (tx) => {
      const snap = await tx.get(ref);
      const current = snap.exists() ? toRemoteDoc(snap) : null;
      const decision = decide(current);
      if (decision.action === 'skip') return { current, written: null };
      tx.set(ref, { ...decision.doc.data, syncVersion: decision.doc.syncVersion, serverUpdatedAt: serverTimestamp() });
      return { current, written: decision.doc };
    });
  }

  async pull(entity: EntityName, cursor: string | null) {
    const constraints = [orderBy('serverUpdatedAt'), orderBy(documentId())];
    let q = query(this.col(entity), ...constraints, limit(PAGE));
    if (cursor) {
      const c = JSON.parse(cursor) as { s: number; n: number; id: string };
      q = query(this.col(entity), ...constraints, startAfter(new Timestamp(c.s, c.n), c.id), limit(PAGE));
    }
    const snap = await getDocs(q);
    const docs = snap.docs.map(toRemoteDoc);
    const last = snap.docs[snap.docs.length - 1];
    let next = cursor;
    if (last) {
      const ts = last.get('serverUpdatedAt') as Timestamp | null;
      if (ts) next = JSON.stringify({ s: ts.seconds, n: ts.nanoseconds, id: last.id });
    }
    return { docs, cursor: next };
  }
}
