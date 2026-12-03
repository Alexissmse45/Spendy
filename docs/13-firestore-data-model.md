# 13. Firestore collections and data structure

Source of truth: `src/database/entities.ts` (field mapping SQLite ⇄ Firestore) and the `hasOnly([...])` lists in `firestore.rules`.

```mermaid
flowchart TD
  U[users/{uid}<br/>profile only] --> T[transactions/{transactionId}]
  U --> C[categories/{categoryId}]
  U --> P[paymentMethods/{paymentMethodId}]
  U --> B[budgets/{budgetId}]
  U --> S[scheduledExpenses/{expenseId}]
  U --> F[financialSettings/default]
```

## Conventions

- **Money** is an integer in minor units (`amountMinor`, centavos for PHP). `15000` = ₱150.00.
- **Calendar dates** (`transactionDate`, `dueDate`, `startDate`) are `YYYY-MM-DD` strings in the user's local calendar.
- **Timestamps** `createdAt`, `updatedAt`, `deletedAt` are epoch milliseconds set by the device.
- **`serverUpdatedAt`** is a Firestore server timestamp written on every sync write (rules require `== request.time`). The pull cursor uses it.
- **`syncVersion`** starts at 1 and must increase by exactly 1 per write (enforced by rules). It is the optimistic-concurrency version used for conflict detection ([Offline sync](21-offline-sync.md)).
- **Soft delete**: deleting sets `deletedAt` (a tombstone) so the deletion syncs to other devices. Hard deletes happen only during account deletion.
- Each document repeats its ID in a named field (`transactionId`, `categoryId`, …) that must equal the document ID.
- Local-only columns (`receiptLocalUri`, `receiptStatus`, `attachmentLocalUri`, `attachmentStatus`, `syncStatus`) are never uploaded.

## `users/{uid}` — profile

| Field | Type | Notes |
|---|---|---|
| uid | string | = document ID |
| displayName, email, photoURL | string \| null | from the auth provider / profile screen |
| currency | string | `PHP` default |
| timezone | string | `Asia/Manila` default |
| themePreference | `light` \| `dark` \| `system` | |
| createdAt, updatedAt | server timestamp | |

No financial data is stored on the profile.

## `transactions/{transactionId}`

| Field | Type | Notes |
|---|---|---|
| transactionId | string | UUID (or `pay_<expenseId>` when created by "Mark as paid") |
| type | `expense` \| `income` | |
| amountMinor | int | 1 … 99,999,999,999 |
| currency | string | ISO 4217, e.g. `PHP` |
| categoryId | string | |
| description | string | ≤ 200 chars |
| paymentMethodId | string \| null | |
| transactionDate | `YYYY-MM-DD` | |
| receiptURL | string \| null | must start with `https://res.cloudinary.com/` |
| receiptPublicId | string \| null | must start with `spendy/{uid}/` |
| scheduledExpenseId | string \| null | link to the scheduled payment |
| createdAt, updatedAt, deletedAt, syncVersion, serverUpdatedAt | | see conventions |

## `categories/{categoryId}`

`categoryId, name (≤40), type (expense|income), icon (Ionicons name), color (#RRGGBB), isDefault` + sync fields. Default categories have stable IDs such as `exp_food`, `inc_salary` (`src/constants/defaults.ts`), so every device seeds identical documents.

## `paymentMethods/{paymentMethodId}`

`paymentMethodId, name, icon, isDefault` + sync fields. Defaults: `pm_cash`, `pm_gcash`, `pm_maya`, `pm_bank`, `pm_debit`, `pm_credit`, `pm_other`.

## `budgets/{budgetId}`

| Field | Type | Notes |
|---|---|---|
| budgetId | string | |
| categoryId | string \| null | `null` = overall monthly budget |
| amountMinor | int | limit |
| currency | string | |
| period | `monthly` | |
| startDate | `YYYY-MM-DD` | |
| endDate | `YYYY-MM-DD` \| null | |
| alertThresholds | int[] (≤10) | e.g. `[50, 75, 90, 100]` |

## `scheduledExpenses/{expenseId}`

| Field | Type | Notes |
|---|---|---|
| expenseId | string | first occurrence: UUID; later occurrences: `<seriesId>__<dueDate>` |
| title | string | ≤ 80 |
| amountMinor, currency, categoryId | | |
| dueDate | `YYYY-MM-DD` | |
| description | string | |
| recurrence | map | `{ frequency: none|daily|weekly|monthly|yearly, interval: int, until: date|null }` |
| paymentStatus | `upcoming` \| `paid` \| `cancelled` | "Due soon" and "Overdue" are derived from `dueDate` in the app |
| reminderSettings | map | `{ enabled: bool, daysBefore: int[] }` |
| attachmentURL, attachmentPublicId | string \| null | Cloudinary, own folder only |
| paidTransactionId | string \| null | the transaction created by Mark as paid |
| seriesId | string | ID of the first occurrence |

## `financialSettings/default`

Only the document ID `default` is allowed.

| Field | Type |
|---|---|
| settingsId | `default` |
| monthlySalaryMinor, additionalIncomeMinor, startingBalanceMinor, savingsGoalMinor, monthlyBudgetMinor | int \| null (starting balance may be negative) |
| currency | string |
| privacySettings | map `{ hideBalances, protectFinancialOverview }` |

## Local mirror

The same records live in SQLite tables (`transactions`, `categories`, `payment_methods`, `budgets`, `scheduled_expenses`, `financial_settings`) plus local-only tables (`sync_outbox`, `sync_meta`, `sync_conflicts`, `budget_alerts`, `notification_map`, `app_settings`). See [SQLite](20-sqlite.md).

Next: [Security Rules](14-firestore-security-rules.md)
