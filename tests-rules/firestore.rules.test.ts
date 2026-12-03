/**
 * Firestore Security Rules tests — run against the Firestore emulator:
 *   npm run test:rules
 * (wraps `firebase emulators:exec --only firestore`; requires Java 11+)
 */
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc, setLogLevel, Timestamp } from 'firebase/firestore';
import { readFileSync } from 'fs';
import { resolve } from 'path';

let env: RulesTestEnvironment;
const ALICE = 'alice';
const BOB = 'bob';

const verified = { email: 'alice@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' as const } };

const tx = (id: string, over: Record<string, unknown> = {}) => ({
  transactionId: id,
  type: 'expense',
  amountMinor: 15000,
  currency: 'PHP',
  categoryId: 'exp_food',
  description: 'Lunch',
  paymentMethodId: 'pm_cash',
  transactionDate: '2026-11-09',
  receiptURL: null,
  receiptPublicId: null,
  scheduledExpenseId: null,
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
  syncVersion: 1,
  serverUpdatedAt: serverTimestamp(),
  ...over,
});

beforeAll(async () => {
  setLogLevel('error'); // denied writes are expected; keep output readable
  env = await initializeTestEnvironment({
    projectId: 'demo-spendy-rules',
    firestore: { rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

const alice = () => env.authenticatedContext(ALICE, verified).firestore();

describe('ownership', () => {
  it('lets a user create and read their own transaction', async () => {
    const db = alice();
    await assertSucceeds(setDoc(doc(db, `users/${ALICE}/transactions/t1`), tx('t1')));
    await assertSucceeds(getDoc(doc(db, `users/${ALICE}/transactions/t1`)));
  });

  it("blocks reading or writing another user's records", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `users/${BOB}/transactions/t1`), { ...tx('t1'), serverUpdatedAt: Timestamp.now() });
    });
    const db = alice();
    await assertFails(getDoc(doc(db, `users/${BOB}/transactions/t1`)));
    await assertFails(setDoc(doc(db, `users/${BOB}/transactions/t2`), tx('t2')));
  });

  it('blocks unauthenticated (guest) access', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, `users/${ALICE}/transactions/t1`)));
    await assertFails(setDoc(doc(db, `users/${ALICE}/transactions/t1`), tx('t1')));
  });

  it('blocks anonymous Firebase users', async () => {
    const db = env.authenticatedContext(ALICE, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
    await assertFails(setDoc(doc(db, `users/${ALICE}/transactions/t1`), tx('t1')));
  });

  it('requires a verified email for writes', async () => {
    const db = env.authenticatedContext(ALICE, { ...verified, email_verified: false }).firestore();
    await assertFails(setDoc(doc(db, `users/${ALICE}/transactions/t1`), tx('t1')));
  });

  it('blocks unknown collections', async () => {
    await assertFails(setDoc(doc(alice(), `users/${ALICE}/secrets/x`), { a: 1 }));
  });
});

describe('validation', () => {
  it.each([
    ['zero amount', { amountMinor: 0 }],
    ['negative amount', { amountMinor: -5 }],
    ['float amount', { amountMinor: 1.5 }],
    ['bad type', { type: 'transfer' }],
    ['bad date', { transactionDate: '09/11/2026' }],
    ['id mismatch', { transactionId: 'other' }],
    ['extra field', { hacked: true }],
    ['non-cloudinary receipt', { receiptURL: 'https://evil.example.com/x.jpg' }],
    ["another user's image", { receiptURL: 'https://res.cloudinary.com/demo/image/upload/x.jpg', receiptPublicId: 'spendy/bob/receipts/x' }],
    ['client-chosen server time', { serverUpdatedAt: Timestamp.fromMillis(0) }],
  ])('rejects %s', async (_label, over) => {
    await assertFails(setDoc(doc(alice(), `users/${ALICE}/transactions/t1`), tx('t1', over)));
  });

  it('accepts own Cloudinary receipt', async () => {
    await assertSucceeds(
      setDoc(doc(alice(), `users/${ALICE}/transactions/t1`), tx('t1', { receiptURL: 'https://res.cloudinary.com/demo/image/upload/v1/x.jpg', receiptPublicId: `spendy/${ALICE}/receipts/x` })),
    );
  });
});

describe('sync versioning', () => {
  it('requires syncVersion to increase by exactly one', async () => {
    const db = alice();
    const ref = doc(db, `users/${ALICE}/transactions/t1`);
    await assertSucceeds(setDoc(ref, tx('t1')));
    await assertFails(setDoc(ref, tx('t1', { syncVersion: 1, amountMinor: 2 }))); // stale
    await assertFails(setDoc(ref, tx('t1', { syncVersion: 3, amountMinor: 2 }))); // skipped
    await assertSucceeds(setDoc(ref, tx('t1', { syncVersion: 2, amountMinor: 2 })));
  });

  it('allows soft delete (tombstone) as an update', async () => {
    const ref = doc(alice(), `users/${ALICE}/transactions/t1`);
    await assertSucceeds(setDoc(ref, tx('t1')));
    await assertSucceeds(setDoc(ref, tx('t1', { syncVersion: 2, deletedAt: 123 })));
  });
});

describe('other entities', () => {
  const meta = { createdAt: 1, updatedAt: 1, deletedAt: null, syncVersion: 1, serverUpdatedAt: serverTimestamp() };

  it('financial settings only at id "default" and allow negative starting balance', async () => {
    const data = {
      settingsId: 'default',
      monthlySalaryMinor: null,
      additionalIncomeMinor: null,
      startingBalanceMinor: -5000,
      savingsGoalMinor: 100000,
      monthlyBudgetMinor: null,
      currency: 'PHP',
      privacySettings: { hideBalances: false, protectFinancialOverview: false },
      ...meta,
    };
    await assertSucceeds(setDoc(doc(alice(), `users/${ALICE}/financialSettings/default`), data));
    await assertFails(setDoc(doc(alice(), `users/${ALICE}/financialSettings/other`), { ...data, settingsId: 'other' }));
  });

  it('budgets and scheduled expenses validate', async () => {
    await assertSucceeds(
      setDoc(doc(alice(), `users/${ALICE}/budgets/b1`), {
        budgetId: 'b1',
        categoryId: 'exp_food',
        amountMinor: 500000,
        currency: 'PHP',
        period: 'monthly',
        startDate: '2026-11-01',
        endDate: null,
        alertThresholds: [50, 75, 90, 100],
        ...meta,
      }),
    );
    await assertSucceeds(
      setDoc(doc(alice(), `users/${ALICE}/scheduledExpenses/s1`), {
        expenseId: 's1',
        title: 'Internet',
        amountMinor: 150000,
        currency: 'PHP',
        categoryId: 'exp_bills',
        dueDate: '2026-12-01',
        description: '',
        recurrence: { frequency: 'monthly', interval: 1, until: null },
        paymentStatus: 'upcoming',
        reminderSettings: { enabled: true, daysBefore: [1] },
        attachmentURL: null,
        attachmentPublicId: null,
        paidTransactionId: null,
        seriesId: 's1',
        ...meta,
      }),
    );
  });

  it('profile document must match its owner', async () => {
    const profile = { uid: ALICE, displayName: 'Alice', email: 'alice@example.com', photoURL: null, currency: 'PHP', timezone: 'Asia/Manila', themePreference: 'system', createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(alice(), `users/${ALICE}`), profile));
    await assertFails(setDoc(doc(alice(), `users/${ALICE}`), { ...profile, uid: BOB }));
    await assertFails(setDoc(doc(alice(), `users/${ALICE}`), { ...profile, monthlySalaryMinor: 100 }));
  });
});
