import NetInfo from '@react-native-community/netinfo';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  BudgetsDef,
  CategoriesDef,
  FinancialSettingsDef,
  PaymentMethodsDef,
  ScheduledExpensesDef,
  TransactionsDef,
} from '@/database/entities';
import { LocalDatabase, type ConflictNotice } from '@/database/repositories/localDatabase';
import { openScopedDatabase, type DataScope } from '@/database/sqlite/connection';
import * as actions from '@/features/data/actions';
import { seedGuestDemo } from '@/features/data/guestDemo';
import { newlyCrossedThresholds } from '@/features/finance/calculations';
import { deleteImage, uploadImage } from '@/services/cloudinary/cloudinary';
import { deleteLocalImage, mimeFromUri } from '@/services/cloudinary/imagePicker';
import { notifyBudgetThreshold, rescheduleAll, syncRemindersFor } from '@/services/notifications/notifications';
import { FirestoreRemote } from '@/services/synchronization/firestoreRemote';
import { SyncEngine } from '@/services/synchronization/syncEngine';
import type { Budget, Category, FinancialSettings, PaymentMethod, ScheduledExpense, Transaction } from '@/types/models';
import { FINANCIAL_SETTINGS_ID } from '@/types/models';
import { monthKey, monthRange, today, inRange } from '@/utils/dates';
import { isAuthExpiredError, toAppError } from '@/utils/errors';
import { logger } from '@/utils/logger';
import { DEFAULT_CURRENCY } from '@/utils/money';
import { registerOpenDatabase, releaseDatabase, scopeKey } from './dataRegistry';
import { useSession } from './SessionContext';

export interface SyncState {
  enabled: boolean;
  online: boolean;
  syncing: boolean;
  pending: number;
  failed: number;
  lastSyncedAt: number | null;
  lastError: string | null;
  conflicts: ConflictNotice[];
}

interface DataValue {
  ready: boolean;
  error: string | null;
  scope: DataScope;
  scopeKey: string;
  isGuest: boolean;
  encrypted: boolean;
  db: LocalDatabase | null;
  transactions: Transaction[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  budgets: Budget[];
  scheduled: ScheduledExpense[];
  settings: FinancialSettings | null;
  currency: string;
  sync: SyncState;
  categoryById: Map<string, Category>;
  paymentMethodById: Map<string, PaymentMethod>;
  reload: () => Promise<void>;
  syncNow: () => Promise<void>;
  retry: () => void;
  // mutations
  createTransaction: (id: string, input: Omit<actions.TransactionInput, 'currency'>) => Promise<boolean>;
  updateTransaction: (id: string, patch: Partial<actions.TransactionInput>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  retryUploads: () => Promise<void>;
  saveCategory: (input: { id?: string; name: string; type: 'expense' | 'income'; icon: string; color: string }) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  savePaymentMethod: (input: { id?: string; name: string; icon: string }) => Promise<void>;
  deletePaymentMethod: (id: string) => Promise<void>;
  saveBudget: (input: { id?: string; categoryId: string | null; amountMinor: number; alertThresholds: number[] }) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  createScheduled: (id: string, input: Omit<actions.ScheduledInput, 'currency'>) => Promise<boolean>;
  updateScheduled: (id: string, patch: Partial<actions.ScheduledInput>) => Promise<void>;
  setScheduledStatus: (id: string, status: 'upcoming' | 'cancelled') => Promise<void>;
  deleteScheduled: (id: string) => Promise<void>;
  markScheduledPaid: (id: string, opts: { paidOn: string; paymentMethodId: string | null }) => Promise<actions.MarkPaidResult>;
  saveFinancialSettings: (patch: Partial<FinancialSettings>) => Promise<void>;
  dismissConflict: (id: number) => Promise<void>;
}

const DataContext = createContext<DataValue | null>(null);
const PERIODIC_SYNC_MS = 5 * 60_000;

export function DataProvider({ scope, children }: { scope: DataScope; children: React.ReactNode }) {
  const session = useSession();
  const [db, setDb] = useState<LocalDatabase | null>(null);
  const [encrypted, setEncrypted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [scheduled, setScheduled] = useState<ScheduledExpense[]>([]);
  const [settings, setSettings] = useState<FinancialSettings | null>(null);
  const [sync, setSync] = useState<SyncState>({
    enabled: scope.kind === 'user',
    online: true,
    syncing: false,
    pending: 0,
    failed: 0,
    lastSyncedAt: null,
    lastError: null,
    conflicts: [],
  });
  const engineRef = useRef<SyncEngine | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onlineRef = useRef(true);
  const uploadingRef = useRef(false);
  const key = scopeKey(scope);

  /* ------------------------------------------------------------ open */
  useEffect(() => {
    let cancelled = false;
    let opened: LocalDatabase | null = null;
    (async () => {
      try {
        const handle = await openScopedDatabase(scope);
        if (cancelled) {
          await handle.db.closeAsync().catch(() => undefined);
          return;
        }
        registerOpenDatabase(scope, handle.db);
        const local = new LocalDatabase(handle.db, scope.kind === 'user');
        await local.seedDefaults();
        if (scope.kind === 'guest') await seedGuestDemo(local);
        opened = local;
        engineRef.current = scope.kind === 'user' ? new SyncEngine(local, new FirestoreRemote(scope.uid)) : null;
        setEncrypted(handle.encrypted);
        setDb(local);
      } catch (e) {
        logger.error('data', 'Could not open local database', e);
        if (!cancelled) setError(toAppError(e, "Spendy couldn't open its storage on this device.").userMessage);
      }
    })();
    return () => {
      cancelled = true;
      engineRef.current = null;
      if (opened) releaseDatabase(opened.db);
      setDb(null);
    };
  }, [key, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------------------------------------ load */
  const reload = useCallback(async () => {
    if (!db) return;
    try {
      const [t, c, p, b, s, fs] = await Promise.all([
        db.list(TransactionsDef, { orderBy: 'transaction_date DESC, created_at DESC' }),
        db.list(CategoriesDef, { orderBy: 'is_default DESC, name ASC' }),
        db.list(PaymentMethodsDef, { orderBy: 'is_default DESC, name ASC' }),
        db.list(BudgetsDef, { orderBy: 'created_at ASC' }),
        db.list(ScheduledExpensesDef, { orderBy: 'due_date ASC' }),
        db.get(FinancialSettingsDef, FINANCIAL_SETTINGS_ID),
      ]);
      setTransactions(t);
      setCategories(c);
      setPaymentMethods(p);
      setBudgets(b);
      setScheduled(s);
      setSettings(fs);
      const counts = await db.pendingCount();
      const conflicts = db.syncEnabled ? await db.listConflicts() : [];
      setSync((prev) => ({ ...prev, pending: counts.pending, failed: counts.failed, conflicts }));
    } catch (e) {
      logger.error('data', 'Reload failed', e);
      setError(toAppError(e).userMessage);
    }
  }, [db]);

  useEffect(() => {
    // Async load from SQLite; state is set after the awaited queries resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (db) reload();
  }, [db, reload]);

  /* ------------------------------------------------------------ uploads */
  const processUploads = useCallback(async () => {
    if (!db || !db.syncEnabled || !onlineRef.current || uploadingRef.current) return;
    uploadingRef.current = true;
    try {
      const txs = (await db.list(TransactionsDef)).filter((t) => t.receiptLocalUri && (t.receiptStatus === 'local' || t.receiptStatus === 'failed'));
      for (const t of txs) {
        try {
          const up = await uploadImage(t.receiptLocalUri!, mimeFromUri(t.receiptLocalUri!), 'receipt');
          const latest = await db.get(TransactionsDef, t.id);
          if (!latest || latest.receiptLocalUri !== t.receiptLocalUri) continue; // replaced meanwhile
          await db.save(TransactionsDef, t.id, { receiptURL: up.secureUrl, receiptPublicId: up.publicId, receiptStatus: 'uploaded', receiptLocalUri: null });
          deleteLocalImage(t.receiptLocalUri);
        } catch (e) {
          if (isAuthExpiredError(e)) session.setNeedsReauth(true);
          await db.save(TransactionsDef, t.id, { receiptStatus: 'failed' }).catch(() => undefined);
          logger.warn('upload', 'Receipt upload failed — will retry', e);
          if (toAppError(e).kind === 'network') break;
        }
      }
      const sch = (await db.list(ScheduledExpensesDef)).filter((s) => s.attachmentLocalUri && (s.attachmentStatus === 'local' || s.attachmentStatus === 'failed'));
      for (const s of sch) {
        try {
          const up = await uploadImage(s.attachmentLocalUri!, mimeFromUri(s.attachmentLocalUri!), 'receipt');
          const latest = await db.get(ScheduledExpensesDef, s.id);
          if (!latest || latest.attachmentLocalUri !== s.attachmentLocalUri) continue;
          await db.save(ScheduledExpensesDef, s.id, { attachmentURL: up.secureUrl, attachmentPublicId: up.publicId, attachmentStatus: 'uploaded', attachmentLocalUri: null });
          deleteLocalImage(s.attachmentLocalUri);
        } catch (e) {
          await db.save(ScheduledExpensesDef, s.id, { attachmentStatus: 'failed' }).catch(() => undefined);
          if (toAppError(e).kind === 'network') break;
        }
      }
    } finally {
      uploadingRef.current = false;
    }
  }, [db, session]);

  /* ------------------------------------------------------------ sync */
  const runSync = useCallback(
    async (force = false) => {
      const engine = engineRef.current;
      if (!engine || !db) return;
      if (!onlineRef.current && !force) return;
      setSync((s) => ({ ...s, syncing: true }));
      try {
        await processUploads();
        const report = await engine.run({ force });
        if (report.stoppedReason === 'auth') session.setNeedsReauth(true);
        setSync((s) => ({
          ...s,
          lastSyncedAt: report.stoppedReason === 'done' ? Date.now() : s.lastSyncedAt,
          lastError: report.stoppedReason === 'offline' ? 'offline' : report.stoppedReason === 'auth' ? 'auth' : report.failed || report.stoppedReason === 'error' ? 'failed' : null,
        }));
        if (report.pulled > 0 || report.conflicts > 0) {
          await reload();
          const all = await db.list(ScheduledExpensesDef);
          rescheduleAll(db, all).catch(() => undefined);
        }
      } catch (e) {
        logger.warn('sync', 'Sync cycle failed', e);
        setSync((s) => ({ ...s, lastError: 'failed' }));
      } finally {
        setSync((s) => ({ ...s, syncing: false }));
        await reload();
      }
    },
    [db, processUploads, reload, session],
  );

  const scheduleSync = useCallback(
    (delay = 1500) => {
      if (!engineRef.current) return;
      if (syncTimer.current) clearTimeout(syncTimer.current);
      syncTimer.current = setTimeout(() => runSync(), delay);
    },
    [runSync],
  );

  useEffect(() => {
    if (!db || scope.kind !== 'user') return;
    const unsubNet = NetInfo.addEventListener((state) => {
      const online = !!state.isConnected && state.isInternetReachable !== false;
      const cameOnline = online && !onlineRef.current;
      onlineRef.current = online;
      setSync((s) => ({ ...s, online }));
      if (cameOnline) scheduleSync(500);
    });
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') scheduleSync(500);
    });
    const interval = setInterval(() => runSync(), PERIODIC_SYNC_MS);
    scheduleSync(300);
    return () => {
      unsubNet();
      sub.remove();
      clearInterval(interval);
      if (syncTimer.current) clearTimeout(syncTimer.current);
    };
  }, [db, scope.kind, scheduleSync, runSync]);

  /* ------------------------------------------------------------ helpers */
  const currency = settings?.currency ?? DEFAULT_CURRENCY;
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const paymentMethodById = useMemo(() => new Map(paymentMethods.map((p) => [p.id, p])), [paymentMethods]);

  const requireDb = useCallback(() => {
    if (!db) throw toAppError(new Error('database not ready'), 'Your data is still loading. Please try again.');
    return db;
  }, [db]);

  /** Wraps a mutation: run, reload state, queue sync. */
  const mutate = useCallback(
    async <T,>(fn: (d: LocalDatabase) => Promise<T>): Promise<T> => {
      const d = requireDb();
      try {
        const res = await fn(d);
        await reload();
        scheduleSync();
        return res;
      } catch (e) {
        throw toAppError(e, 'Could not save your change. Your existing data was not modified.');
      }
    },
    [requireDb, reload, scheduleSync],
  );

  /** Fire budget alerts for thresholds crossed by a change to current-month expenses. */
  const checkBudgets = useCallback(
    async (d: LocalDatabase, before: Transaction[]) => {
      const after = await d.list(TransactionsDef);
      const range = monthRange(today());
      const spent = (list: Transaction[], categoryId: string | null) =>
        list
          .filter((t) => t.deletedAt == null && t.type === 'expense' && inRange(t.transactionDate, range) && (categoryId == null || t.categoryId === categoryId))
          .reduce((s, t) => s + t.amountMinor, 0);
      const liveBudgets = (await d.list(BudgetsDef)).filter((b) => b.deletedAt == null);
      for (const b of liveBudgets) {
        const pb = spent(before, b.categoryId);
        const pa = spent(after, b.categoryId);
        const crossed = newlyCrossedThresholds(pb, pa, b.amountMinor, b.alertThresholds);
        const top = crossed[crossed.length - 1];
        if (top != null) {
          await notifyBudgetThreshold(d, {
            budgetId: b.id,
            month: monthKey(range.start),
            threshold: top,
            categoryName: b.categoryId ? (categoryById.get(b.categoryId)?.name ?? 'category') : 'overall',
            remainingMinor: b.amountMinor - pa,
            currency: b.currency,
          });
        }
      }
    },
    [categoryById],
  );

  const value: DataValue = {
    ready: !!db && !!settings,
    error,
    scope,
    scopeKey: key,
    isGuest: scope.kind === 'guest',
    encrypted,
    db,
    transactions,
    categories,
    paymentMethods,
    budgets,
    scheduled,
    settings,
    currency,
    sync,
    categoryById,
    paymentMethodById,
    reload,
    syncNow: () => runSync(true),
    retry: () => {
      setError(null);
      setAttempt((a) => a + 1);
    },

    createTransaction: (id, input) =>
      mutate(async (d) => {
        const before = await d.list(TransactionsDef);
        const created = await actions.createTransaction(d, id, { ...input, currency });
        if (created) await checkBudgets(d, before);
        return created;
      }),
    updateTransaction: (id, patch) =>
      mutate(async (d) => {
        const before = await d.list(TransactionsDef);
        const prev = before.find((t) => t.id === id);
        await actions.updateTransaction(d, id, patch);
        if (patch.receipt !== undefined && prev) {
          if (prev.receiptLocalUri && prev.receiptLocalUri !== patch.receipt?.localUri) deleteLocalImage(prev.receiptLocalUri);
          if (prev.receiptPublicId) deleteImage(prev.receiptPublicId).catch(() => undefined); // best effort
        }
        await checkBudgets(d, before);
      }),
    deleteTransaction: (id) =>
      mutate(async (d) => {
        const tx = await d.get(TransactionsDef, id);
        await actions.deleteTransaction(d, id);
        deleteLocalImage(tx?.receiptLocalUri);
        if (tx?.scheduledExpenseId) {
          const s = await d.get(ScheduledExpensesDef, tx.scheduledExpenseId);
          if (s) await syncRemindersFor(d, s);
        }
      }),
    retryUploads: async () => {
      const d = requireDb();
      const failed = (await d.list(TransactionsDef)).filter((t) => t.receiptStatus === 'failed');
      for (const t of failed) await d.save(TransactionsDef, t.id, { receiptStatus: 'local' });
      await reload();
      await runSync(true);
    },
    saveCategory: (input) => mutate((d) => actions.saveCategory(d, input)),
    deleteCategory: (id) =>
      mutate((d) =>
        actions.deleteCategory(
          d,
          id,
          transactions.some((t) => t.categoryId === id) || budgets.some((b) => b.categoryId === id) || scheduled.some((s) => s.categoryId === id && s.deletedAt == null),
        ),
      ),
    savePaymentMethod: (input) => mutate((d) => actions.savePaymentMethod(d, input)),
    deletePaymentMethod: (id) => mutate((d) => actions.deletePaymentMethod(d, id)),
    saveBudget: (input) => mutate((d) => actions.saveBudget(d, { ...input, currency }, budgets)),
    deleteBudget: (id) => mutate((d) => actions.deleteBudget(d, id)),
    createScheduled: (id, input) =>
      mutate(async (d) => {
        const ok = await actions.createScheduled(d, id, { ...input, currency });
        const item = await d.get(ScheduledExpensesDef, id);
        if (item) await syncRemindersFor(d, item);
        return ok;
      }),
    updateScheduled: (id, patch) =>
      mutate(async (d) => {
        const prev = await d.get(ScheduledExpensesDef, id);
        const item = await actions.updateScheduled(d, id, patch);
        if (patch.attachment !== undefined && prev?.attachmentLocalUri && prev.attachmentLocalUri !== patch.attachment?.localUri) deleteLocalImage(prev.attachmentLocalUri);
        await syncRemindersFor(d, item);
      }),
    setScheduledStatus: (id, status) =>
      mutate(async (d) => {
        await actions.setScheduledStatus(d, id, status);
        const item = await d.get(ScheduledExpensesDef, id);
        if (item) await syncRemindersFor(d, item);
      }),
    deleteScheduled: (id) =>
      mutate(async (d) => {
        await actions.deleteScheduled(d, id);
        const item = await d.get(ScheduledExpensesDef, id);
        if (item) await syncRemindersFor(d, item);
      }),
    markScheduledPaid: (id, opts) =>
      mutate(async (d) => {
        const before = await d.list(TransactionsDef);
        const res = await actions.markScheduledPaid(d, id, opts);
        const item = await d.get(ScheduledExpensesDef, id);
        if (item) await syncRemindersFor(d, item);
        if (res.nextOccurrence) await syncRemindersFor(d, res.nextOccurrence);
        if (!res.alreadyPaid) await checkBudgets(d, before);
        return res;
      }),
    saveFinancialSettings: (patch) => mutate((d) => actions.saveFinancialSettings(d, patch)),
    dismissConflict: async (id) => {
      await requireDb().dismissConflict(id);
      await reload();
    },
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

export function useOptionalData(): DataValue | null {
  return useContext(DataContext);
}
