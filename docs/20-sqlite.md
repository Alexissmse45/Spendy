# 20 — SQLite database configuration

Spendy uses **expo-sqlite** as the primary data store. Every screen reads from SQLite; Firestore is a sync target. Nothing extra needs to be installed or configured — the database is created on first launch.

## One database per identity

`src/database/sqlite/connection.ts`

| Identity | File | Synced? |
|---|---|---|
| Signed-in user | `spendy-user-<uid>.db` | Yes |
| Guest | `spendy-guest.db` | Never |

Separate files make it impossible to mix guest and account data, and let sign-out delete exactly one user's cache.

## Encryption (SQLCipher)

- `app.config.ts` enables `['expo-sqlite', { useSQLCipher: true }]`.
- On first open, a random 32-byte key is generated (`expo-crypto`) and stored in **SecureStore** as `spendy.dbkey.<dbname>` with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
- The key is applied with `PRAGMA key` as the first statement; `PRAGMA cipher_version` reports whether SQLCipher is actually present. Settings › Profile shows *Encrypted on this device* when it is.
- SQLCipher is **not available in Expo Go or on web**; there the database is unencrypted (the app still works).
- If the key is lost (e.g. Android keystore reset) and the file can't be read, the local cache is deleted and recreated. Signed-in users get their data back on the next sync; unsynced changes on that device are lost.

## Schema and migrations

`src/database/migrations/index.ts` holds an ordered array of SQL migrations. The applied count is stored in `PRAGMA user_version`; on open, each pending migration runs inside a transaction. **Never edit a shipped migration — append a new one.**

Tables (migration 1):

| Table | Purpose |
|---|---|
| `transactions`, `categories`, `payment_methods`, `budgets`, `scheduled_expenses`, `financial_settings` | Domain records. Each has `created_at`, `updated_at`, `deleted_at` (tombstone), `sync_version`, `sync_status`. |
| `sync_outbox` | One row per record waiting to upload; `rev` increments on each local edit. |
| `sync_meta` | Pull cursors per collection. |
| `sync_conflicts` | Copies of both sides when a conflict was resolved. |
| `budget_alerts` | Thresholds already notified (budget, month, threshold). |
| `notification_map` | Scheduled notification IDs per record. |
| `app_settings` | Device-local preferences (notification settings, demo flag). Never synced. |

Money columns are `INTEGER` minor units (centavos) with `CHECK (amount_minor > 0)`; dates are `TEXT` `YYYY-MM-DD`; timestamps are epoch milliseconds.

## Repository layer

- `src/database/entities.ts` maps each entity's camelCase fields to snake_case columns and to Firestore fields. Columns marked `local: true` (`receiptLocalUri`, `receiptStatus`, `attachmentLocalUri`, `attachmentStatus`) never leave the device.
- `src/database/repositories/localDatabase.ts` (`LocalDatabase`) does all reads/writes. `save()` and `insertIfAbsent()` write the record **and** its outbox entry in one transaction, so a crash can't leave a change unqueued. `softDelete()` sets `deleted_at` instead of removing the row.
- Default categories and payment methods have fixed IDs (`exp_food`, `pm_cash`, …) so every device seeds identical rows.

## Inspecting the database during development

The file lives in the app sandbox, so the easiest route is the Expo dev tools plugin or reading through the app. On an Android emulator with a debuggable build:

**Directory:** any · **OS:** any (requires Android SDK platform-tools)

```bash
adb shell run-as com.alexis2026.spendy ls files/SQLite
```

Success: a listing such as `spendy-user-<uid>.db`. Because the database is SQLCipher-encrypted, opening it in a desktop SQLite browser requires the key from SecureStore; this is intentional.

Error `run-as: package not debuggable` → use a development build, not a release build.

Next: [21 — Offline-first sync](21-offline-sync.md)
