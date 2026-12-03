/**
 * Ordered SQLite migrations. The index + 1 is stored in `PRAGMA user_version`.
 * Never edit a shipped migration — append a new one.
 */
const SYNC_COLUMNS = `
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  sync_version INTEGER NOT NULL DEFAULT 0,
  sync_status TEXT NOT NULL DEFAULT 'pending'`;

export const MIGRATIONS: string[] = [
  /* 1 — initial schema */ `
  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense','income')),
    icon TEXT NOT NULL,
    color TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE IF NOT EXISTS payment_methods (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    ${SYNC_COLUMNS}
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('expense','income')),
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    currency TEXT NOT NULL,
    category_id TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    payment_method_id TEXT,
    transaction_date TEXT NOT NULL,
    receipt_url TEXT,
    receipt_public_id TEXT,
    receipt_local_uri TEXT,
    receipt_status TEXT NOT NULL DEFAULT 'none',
    scheduled_expense_id TEXT,
    ${SYNC_COLUMNS}
  );
  CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions (transaction_date);
  CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions (category_id);

  CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY NOT NULL,
    category_id TEXT,
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    currency TEXT NOT NULL,
    period TEXT NOT NULL DEFAULT 'monthly',
    start_date TEXT NOT NULL,
    end_date TEXT,
    alert_thresholds TEXT NOT NULL DEFAULT '[50,75,90,100]',
    ${SYNC_COLUMNS}
  );

  CREATE TABLE IF NOT EXISTS scheduled_expenses (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    currency TEXT NOT NULL,
    category_id TEXT NOT NULL,
    due_date TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    recurrence TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'upcoming',
    reminder_settings TEXT NOT NULL,
    attachment_url TEXT,
    attachment_public_id TEXT,
    attachment_local_uri TEXT,
    attachment_status TEXT NOT NULL DEFAULT 'none',
    paid_transaction_id TEXT,
    series_id TEXT NOT NULL,
    ${SYNC_COLUMNS}
  );
  CREATE INDEX IF NOT EXISTS idx_sched_due ON scheduled_expenses (due_date);

  CREATE TABLE IF NOT EXISTS financial_settings (
    id TEXT PRIMARY KEY NOT NULL,
    monthly_salary_minor INTEGER,
    additional_income_minor INTEGER,
    starting_balance_minor INTEGER,
    savings_goal_minor INTEGER,
    monthly_budget_minor INTEGER,
    currency TEXT NOT NULL DEFAULT 'PHP',
    privacy_settings TEXT NOT NULL,
    ${SYNC_COLUMNS}
  );

  -- One pending entry per record; rev increments on every local change.
  CREATE TABLE IF NOT EXISTS sync_outbox (
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    rev INTEGER NOT NULL DEFAULT 1,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (entity, entity_id)
  );

  CREATE TABLE IF NOT EXISTS sync_meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS sync_conflicts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    winner TEXT NOT NULL,
    local_json TEXT NOT NULL,
    remote_json TEXT NOT NULL,
    detected_at INTEGER NOT NULL,
    dismissed INTEGER NOT NULL DEFAULT 0
  );

  -- Budget threshold alerts already sent (budget, month, threshold) — prevents repeats.
  CREATE TABLE IF NOT EXISTS budget_alerts (
    budget_id TEXT NOT NULL,
    month TEXT NOT NULL,
    threshold INTEGER NOT NULL,
    PRIMARY KEY (budget_id, month, threshold)
  );

  -- Scheduled local notification ids per record, so they can be cancelled.
  CREATE TABLE IF NOT EXISTS notification_map (
    entity_id TEXT NOT NULL,
    notification_id TEXT NOT NULL,
    PRIMARY KEY (entity_id, notification_id)
  );

  -- Device-local preferences (notification settings, etc.). Never synced.
  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;
