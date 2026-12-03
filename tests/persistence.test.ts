/**
 * @jest-environment node
 *
 * Persistence integration tests: real migrations + LocalDatabase + domain
 * actions on a real SQLite engine (node:sqlite).
 */
import { MIGRATIONS } from '@/database/migrations';
import { BudgetsDef, FinancialSettingsDef, ScheduledExpensesDef, TransactionsDef } from '@/database/entities';
import { LocalDatabase } from '@/database/repositories/localDatabase';
import * as actions from '@/features/data/actions';
import { seedGuestDemo } from '@/features/data/guestDemo';
import { availableBalance } from '@/features/finance/calculations';
import { paymentTransactionId } from '@/features/scheduled-expenses/scheduling';
import { openTestDatabase } from './fakes/nodeSqlite';

jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));

async function setup(syncEnabled = true) {
  const raw = openTestDatabase();
  for (let v = 0; v < MIGRATIONS.length; v++) {
    await raw.execAsync(MIGRATIONS[v]);
    await raw.execAsync(`PRAGMA user_version = ${v + 1}`);
  }
  const db = new LocalDatabase(raw, syncEnabled);
  await db.seedDefaults();
  return db;
}

const input = (over: Partial<actions.TransactionInput> = {}): actions.TransactionInput => ({
  type: 'expense',
  amountMinor: 15000,
  categoryId: 'exp_food',
  transactionDate: '2026-11-09',
  description: 'Lunch',
  paymentMethodId: 'pm_cash',
  currency: 'PHP',
  ...over,
});

describe('seeding & migrations', () => {
  it('seeds default categories, payment methods and settings once (idempotent)', async () => {
    const db = await setup();
    await db.seedDefaults();
    const cats = await db.db.getAllAsync<{ n: number }>('SELECT COUNT(*) AS n FROM categories');
    const pms = await db.db.getAllAsync<{ n: number }>('SELECT COUNT(*) AS n FROM payment_methods');
    expect(cats[0].n).toBe(20);
    expect(pms[0].n).toBe(7);
    const settings = await db.get(FinancialSettingsDef, 'default');
    expect(settings).toMatchObject({ startingBalanceMinor: null, monthlySalaryMinor: null, currency: 'PHP' });
  });

  it('enforces amount > 0 at the database level', async () => {
    const db = await setup();
    await expect(actions.createTransaction(db, 'bad', input({ amountMinor: 0 }))).rejects.toThrow();
  });
});

describe('transactions', () => {
  it('creates locally first and queues exactly one outbox entry', async () => {
    const db = await setup();
    const before = (await db.pendingCount()).pending;
    expect(await actions.createTransaction(db, 't1', input())).toBe(true);
    const tx = await db.get(TransactionsDef, 't1');
    expect(tx).toMatchObject({ amountMinor: 15000, syncStatus: 'pending', syncVersion: 0, deletedAt: null });
    expect((await db.pendingCount()).pending).toBe(before + 1);
  });

  it('prevents duplicates when Save is submitted twice with the same id', async () => {
    const db = await setup();
    expect(await actions.createTransaction(db, 't1', input())).toBe(true);
    expect(await actions.createTransaction(db, 't1', input({ amountMinor: 99999 }))).toBe(false);
    const all = await db.list(TransactionsDef);
    expect(all).toHaveLength(1);
    expect(all[0].amountMinor).toBe(15000);
  });

  it('edit bumps the outbox revision; delete is a tombstone that still syncs', async () => {
    const db = await setup();
    await actions.createTransaction(db, 't1', input());
    await actions.updateTransaction(db, 't1', { amountMinor: 20000 });
    const ob = await db.db.getFirstAsync<{ rev: number }>("SELECT rev FROM sync_outbox WHERE entity_id = 't1'");
    expect(ob?.rev).toBe(2);
    await actions.deleteTransaction(db, 't1');
    expect(await db.list(TransactionsDef)).toHaveLength(0);
    const withDeleted = await db.list(TransactionsDef, { includeDeleted: true });
    expect(withDeleted[0].deletedAt).not.toBeNull();
    expect((await db.getForPush('transactions', 't1'))?.deletedAt).not.toBeNull();
  });

  it('markSynced keeps the entry when the record changed during the push', async () => {
    const db = await setup();
    await actions.createTransaction(db, 't1', input());
    const [entry] = (await db.listDueOutbox(Date.now())).filter((e) => e.id === 't1');
    await actions.updateTransaction(db, 't1', { description: 'edited mid-flight' });
    await db.markSynced('transactions', 't1', entry.rev, 1);
    expect(await db.isPending('transactions', 't1')).toBe(true);
    expect((await db.get(TransactionsDef, 't1'))?.syncVersion).toBe(1);
  });

  it('local-only receipt fields never reach the remote payload', async () => {
    const db = await setup();
    await actions.createTransaction(db, 't1', input({ receipt: { localUri: 'file:///r.jpg' } }));
    const push = await db.getForPush('transactions', 't1');
    expect(push?.data).not.toHaveProperty('receiptLocalUri');
    expect(push?.data).not.toHaveProperty('receiptStatus');
    expect(push?.data.transactionId).toBe('t1');
  });

  it('applyRemote keeps the local receipt copy and clears the outbox', async () => {
    const db = await setup();
    await actions.createTransaction(db, 't1', input({ receipt: { localUri: 'file:///r.jpg' } }));
    const push = (await db.getForPush('transactions', 't1'))!;
    await db.applyRemote('transactions', { ...push, syncVersion: 3, data: { ...push.data, description: 'from server' } });
    const tx = await db.get(TransactionsDef, 't1');
    expect(tx).toMatchObject({ description: 'from server', receiptLocalUri: 'file:///r.jpg', syncStatus: 'synced', syncVersion: 3 });
    expect(await db.isPending('transactions', 't1')).toBe(false);
  });
});

describe('scheduled payments', () => {
  const sched = (over: Partial<actions.ScheduledInput> = {}): actions.ScheduledInput => ({
    title: 'Internet',
    amountMinor: 150000,
    categoryId: 'exp_bills',
    dueDate: '2026-01-31',
    description: '',
    recurrence: { frequency: 'monthly', interval: 1, until: null },
    reminderSettings: { enabled: true, daysBefore: [1] },
    currency: 'PHP',
    ...over,
  });

  it('mark as paid creates one expense, preserves the item and schedules the next occurrence', async () => {
    const db = await setup();
    await actions.createScheduled(db, 's1', sched());
    const res = await actions.markScheduledPaid(db, 's1', { paidOn: '2026-01-30', paymentMethodId: 'pm_gcash' });
    expect(res.alreadyPaid).toBe(false);
    const tx = await db.get(TransactionsDef, paymentTransactionId('s1'));
    expect(tx).toMatchObject({ type: 'expense', amountMinor: 150000, transactionDate: '2026-01-30', scheduledExpenseId: 's1' });
    const item = await db.get(ScheduledExpensesDef, 's1');
    expect(item).toMatchObject({ paymentStatus: 'paid', paidTransactionId: tx!.id });
    expect(res.nextOccurrence).toMatchObject({ dueDate: '2026-02-28', paymentStatus: 'upcoming', seriesId: 's1' });
  });

  it('cannot record the same payment twice', async () => {
    const db = await setup();
    await actions.createScheduled(db, 's1', sched());
    await actions.markScheduledPaid(db, 's1', { paidOn: '2026-01-30', paymentMethodId: null });
    const again = await actions.markScheduledPaid(db, 's1', { paidOn: '2026-01-31', paymentMethodId: null });
    expect(again.alreadyPaid).toBe(true);
    expect(await db.list(TransactionsDef)).toHaveLength(1);
    expect((await db.list(ScheduledExpensesDef)).filter((s) => s.paymentStatus === 'upcoming')).toHaveLength(1);
  });

  it('keeps the series anchored to the 31st across short months', async () => {
    const db = await setup();
    await actions.createScheduled(db, 's1', sched());
    const r1 = await actions.markScheduledPaid(db, 's1', { paidOn: '2026-01-31', paymentMethodId: null });
    const r2 = await actions.markScheduledPaid(db, r1.nextOccurrence!.id, { paidOn: '2026-02-28', paymentMethodId: null });
    expect(r2.nextOccurrence!.dueDate).toBe('2026-03-31');
  });

  it('unpaid items do not change the available balance; paying does', async () => {
    const db = await setup();
    await actions.createScheduled(db, 's1', sched({ recurrence: { frequency: 'none', interval: 1, until: null } }));
    expect(availableBalance(100000_00, await db.list(TransactionsDef)).amount).toBe(100000_00);
    await actions.markScheduledPaid(db, 's1', { paidOn: '2026-01-30', paymentMethodId: null });
    expect(availableBalance(100000_00, await db.list(TransactionsDef)).amount).toBe(100000_00 - 150000);
  });

  it('deleting the payment transaction reopens the scheduled item', async () => {
    const db = await setup();
    await actions.createScheduled(db, 's1', sched({ recurrence: { frequency: 'none', interval: 1, until: null } }));
    const r = await actions.markScheduledPaid(db, 's1', { paidOn: '2026-01-30', paymentMethodId: null });
    await actions.deleteTransaction(db, r.transactionId);
    expect(await db.get(ScheduledExpensesDef, 's1')).toMatchObject({ paymentStatus: 'upcoming', paidTransactionId: null });
  });

  it('cancelled items cannot be paid', async () => {
    const db = await setup();
    await actions.createScheduled(db, 's1', sched());
    await actions.setScheduledStatus(db, 's1', 'cancelled');
    await expect(actions.markScheduledPaid(db, 's1', { paidOn: '2026-01-30', paymentMethodId: null })).rejects.toThrow(/cancelled/);
  });
});

describe('budgets & categories', () => {
  it('rejects a second budget for the same category', async () => {
    const db = await setup();
    await actions.saveBudget(db, { categoryId: 'exp_food', amountMinor: 500000, alertThresholds: [50], currency: 'PHP' }, []);
    const existing = await db.list(BudgetsDef);
    await expect(actions.saveBudget(db, { categoryId: 'exp_food', amountMinor: 1, alertThresholds: [], currency: 'PHP' }, existing)).rejects.toThrow(/already has a budget/);
  });

  it('budget alerts are recorded once per budget/month/threshold', async () => {
    const db = await setup();
    expect(await db.markBudgetAlertSent('b1', '2026-11', 75)).toBe(true);
    expect(await db.markBudgetAlertSent('b1', '2026-11', 75)).toBe(false);
    expect(await db.markBudgetAlertSent('b1', '2026-12', 75)).toBe(true);
  });

  it('refuses to delete a category that is in use', async () => {
    const db = await setup();
    await expect(actions.deleteCategory(db, 'exp_food', true)).rejects.toThrow(/used by/);
  });
});

describe('guest mode', () => {
  it('never queues anything for the cloud', async () => {
    const db = await setup(false);
    await seedGuestDemo(db);
    await actions.createTransaction(db, 'g1', input());
    expect(await db.pendingCount()).toEqual({ pending: 0, failed: 0 });
    const n = await db.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sync_outbox');
    expect(n?.n).toBe(0);
    expect((await db.list(TransactionsDef)).length).toBeGreaterThan(5);
  });

  it('refuses to seed demo data into a signed-in database', async () => {
    const db = await setup(true);
    await expect(seedGuestDemo(db)).rejects.toThrow(/guest mode/);
  });
});
