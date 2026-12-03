/**
 * Integration test: real SyncEngine + real FirestoreRemote + real entity
 * mappings, against the Firestore emulator with the production Security Rules.
 * Proves the payloads the app sends are accepted by the rules, that pushes are
 * idempotent, and that a second device pulls the same data.
 *
 *   npm run test:rules
 */
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { setLogLevel, type Firestore } from 'firebase/firestore';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_PAYMENT_METHODS } from '@/constants/defaults';
import {
  BudgetsDef,
  CategoriesDef,
  FinancialSettingsDef,
  PaymentMethodsDef,
  recordToRemoteData,
  ScheduledExpensesDef,
  TransactionsDef,
  type EntityDef,
} from '@/database/entities';
import { FirestoreRemote } from '@/services/synchronization/firestoreRemote';
import { SyncEngine } from '@/services/synchronization/syncEngine';
import type { EntityName } from '@/services/synchronization/types';
import type { Budget, Category, FinancialSettings, PaymentMethod, ScheduledExpense, SyncedRecord, Transaction } from '@/types/models';
import { FakeLocal } from '../tests/fakes/fakeLocal';

jest.mock('@/services/firebase/app', () => ({ firestore: () => { throw new Error('use injected db'); } }));

let env: RulesTestEnvironment;
const UID = 'alice';
const claims = { email: 'alice@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' as const } };

beforeAll(async () => {
  setLogLevel('error');
  env = await initializeTestEnvironment({
    projectId: 'demo-spendy-sync',
    firestore: { rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => env.clearFirestore());

const base = { createdAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000, deletedAt: null, syncVersion: 0, syncStatus: 'pending' as const };

/** Put a domain record into the fake local store exactly as LocalDatabase.getForPush would shape it. */
function addLocal<T extends SyncedRecord>(local: FakeLocal, def: EntityDef<T>, rec: T) {
  local.edit(def.name as EntityName, rec.id, recordToRemoteData(def, rec), rec.updatedAt);
}

function seed(local: FakeLocal) {
  const c = DEFAULT_EXPENSE_CATEGORIES[0];
  addLocal<Category>(local, CategoriesDef, { ...base, id: c.id, name: c.name, type: c.type, icon: c.icon, color: c.color, isDefault: true });
  const p = DEFAULT_PAYMENT_METHODS[1];
  addLocal<PaymentMethod>(local, PaymentMethodsDef, { ...base, id: p.id, name: p.name, icon: p.icon, isDefault: true });
  addLocal<Transaction>(local, TransactionsDef, {
    ...base,
    id: 'tx-1',
    type: 'expense',
    amountMinor: 15000,
    currency: 'PHP',
    categoryId: 'exp_food',
    description: 'Lunch',
    paymentMethodId: 'pm_gcash',
    transactionDate: '2026-11-09',
    receiptURL: 'https://res.cloudinary.com/demo/image/upload/v1/spendy/alice/receipts/r1.jpg',
    receiptPublicId: 'spendy/alice/receipts/r1',
    receiptLocalUri: 'file:///local/only.jpg', // must be stripped before upload
    receiptStatus: 'uploaded',
    scheduledExpenseId: null,
  });
  addLocal<Budget>(local, BudgetsDef, {
    ...base,
    id: 'b-1',
    categoryId: null,
    amountMinor: 1_800_000,
    currency: 'PHP',
    period: 'monthly',
    startDate: '2026-11-01',
    endDate: null,
    alertThresholds: [50, 75, 90, 100],
  });
  addLocal<ScheduledExpense>(local, ScheduledExpensesDef, {
    ...base,
    id: 's-1',
    title: 'Internet',
    amountMinor: 150_000,
    currency: 'PHP',
    categoryId: 'exp_bills',
    dueDate: '2026-12-01',
    description: '',
    recurrence: { frequency: 'monthly', interval: 1, until: null },
    paymentStatus: 'upcoming',
    reminderSettings: { enabled: true, daysBefore: [1] },
    attachmentURL: null,
    attachmentPublicId: null,
    attachmentLocalUri: null,
    attachmentStatus: 'none',
    paidTransactionId: null,
    seriesId: 's-1',
  });
  addLocal<FinancialSettings>(local, FinancialSettingsDef, {
    ...base,
    id: 'default',
    monthlySalaryMinor: 2_500_000,
    additionalIncomeMinor: null,
    startingBalanceMinor: -1000,
    savingsGoalMinor: 500_000,
    monthlyBudgetMinor: null,
    currency: 'PHP',
    privacySettings: { hideBalances: true, protectFinancialOverview: false },
  });
}

const db = (): Firestore => env.authenticatedContext(UID, claims).firestore() as unknown as Firestore;

it('pushes every entity type through the production rules, idempotently', async () => {
  const local = new FakeLocal();
  seed(local);
  const engine = new SyncEngine(local, new FirestoreRemote(UID, db()));

  const first = await engine.run();
  expect(first.stoppedReason).toBe('done');
  expect(first.failed).toBe(0);
  expect(first.pushed).toBe(6);
  expect(local.outbox.size).toBe(0);

  const second = await engine.run(); // nothing pending, nothing new
  expect(second.pushed).toBe(0);
  expect(second.pulled).toBe(0);

  await env.withSecurityRulesDisabled(async (ctx) => {
    const snap = await ctx.firestore().doc(`users/${UID}/transactions/tx-1`).get();
    expect(snap.get('syncVersion')).toBe(1);
    expect(snap.get('receiptLocalUri')).toBeUndefined(); // local-only field never leaves the device
  });
});

it('a second device pulls the data, and edits propagate with version checks', async () => {
  const deviceA = new FakeLocal();
  seed(deviceA);
  const engineA = new SyncEngine(deviceA, new FirestoreRemote(UID, db()));
  await engineA.run();

  const deviceB = new FakeLocal();
  const engineB = new SyncEngine(deviceB, new FirestoreRemote(UID, db()));
  const pulled = await engineB.run();
  expect(pulled.pulled).toBe(6);
  expect(deviceB.records.get('transactions/tx-1')!.data.amountMinor).toBe(15000);

  // Device B edits; device A pulls the change.
  const rec = deviceB.records.get('transactions/tx-1')!;
  deviceB.edit('transactions', 'tx-1', { ...rec.data, amountMinor: 20000, updatedAt: rec.updatedAt + 10 }, rec.updatedAt + 10);
  expect((await engineB.run()).pushed).toBe(1);
  const resA = await engineA.run();
  expect(resA.pulled).toBe(1);
  expect(deviceA.records.get('transactions/tx-1')!.data.amountMinor).toBe(20000);
  expect(deviceA.records.get('transactions/tx-1')!.syncVersion).toBe(2);
});

it('resolves a concurrent edit without overwriting the newer value', async () => {
  const a = new FakeLocal();
  seed(a);
  const engineA = new SyncEngine(a, new FirestoreRemote(UID, db()));
  await engineA.run();
  const b = new FakeLocal();
  const engineB = new SyncEngine(b, new FirestoreRemote(UID, db()));
  await engineB.run();

  const ra = a.records.get('transactions/tx-1')!;
  const rb = b.records.get('transactions/tx-1')!;
  // A edits first (older timestamp) but stays offline; B edits later and syncs.
  a.edit('transactions', 'tx-1', { ...ra.data, amountMinor: 11111, updatedAt: ra.updatedAt + 5 }, ra.updatedAt + 5);
  b.edit('transactions', 'tx-1', { ...rb.data, amountMinor: 22222, updatedAt: rb.updatedAt + 50 }, rb.updatedAt + 50);
  await engineB.run();
  const res = await engineA.run();

  expect(res.conflicts).toBe(1);
  expect(a.conflicts[0].winner).toBe('remote');
  expect(a.records.get('transactions/tx-1')!.data.amountMinor).toBe(22222);
});

it('keeps changes queued when the rules deny the write (wrong account)', async () => {
  const local = new FakeLocal();
  seed(local);
  // Signed in as bob but trying to write alice's documents → permission-denied, record stays queued.
  const bobDb = env.authenticatedContext('bob', { ...claims, email: 'bob@example.com' }).firestore() as unknown as Firestore;
  const engine = new SyncEngine(local, new FirestoreRemote(UID, bobDb));
  const report = await engine.run();
  expect(report.pushed).toBe(0);
  expect(report.failed).toBe(6);
  expect(report.stoppedReason).toBe('error');
  expect(local.outbox.size).toBe(6); // nothing lost; retried later
});
