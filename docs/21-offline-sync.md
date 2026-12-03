# 21 — Offline-first architecture and synchronization

## Principle

**Save locally first, sync later.** Every create/edit/delete writes to SQLite immediately and queues an outbox entry. The UI never waits for the network.

```mermaid
flowchart LR
    UI[Screen] -->|mutation| DC[DataContext.mutate]
    DC --> LDB[(SQLite record + sync_outbox)]
    DC -->|debounce 1.5 s| SE[SyncEngine.run]
    SE -->|push: Firestore transaction| FS[(Firestore users/uid/...)]
    SE -->|pull: serverUpdatedAt cursor| FS
    FS -->|newer docs| LDB
    LDB --> UI
```

## Sync status shown to users

| Record `sync_status` | Meaning | UI |
|---|---|---|
| `synced` | Server has this version | — |
| `pending` | Waiting in outbox | Cloud-upload icon on the row; header pill “N pending” |
| `failed` | Last attempt failed; will retry | Alert icon; pill “Sync failed” |

The header pill (`src/components/common/SyncIndicator.tsx`) also shows *Offline*, *Syncing*, *Sign in to sync* (expired session) and *Guest · not synced*. Tapping it opens **Settings › Sync & sessions**.

## When sync runs

Implemented in `src/contexts/DataContext.tsx`:

- 1.5 s after any local change (debounced)
- When NetInfo reports the device came back online
- When the app returns to the foreground
- Every 5 minutes while open
- Pull-to-refresh on Home
- **Settings › Sync & sessions › Sync now** (forces retry, ignoring backoff)

Each cycle: upload pending images → push outbox → pull changes. Concurrent triggers share one run (no double pushes).

## Push and idempotency

- Record IDs are UUIDs created on the device and used as Firestore document IDs, so re-sending can only overwrite the same document — never duplicate it.
- The add-transaction form fixes the ID when it opens; double-tapping *Save* or retrying uses the same ID (`insertIfAbsent`).
- *Mark as paid* uses deterministic IDs (`pay_<expenseId>`, `<seriesId>__<nextDueDate>`), so it can't record a payment twice even across devices.
- Each push is a Firestore **transaction**: read current doc → decide → write with `syncVersion + 1` and `serverUpdatedAt = serverTimestamp()`. Rules require exactly +1.
- The outbox entry is removed only if its `rev` is unchanged; an edit made mid-push stays queued.

## Conflict resolution

`resolveCommit` in `src/services/synchronization/syncEngine.ts`:

| Situation | Result |
|---|---|
| No remote doc, or remote `syncVersion` ≤ local base version | Write local (no conflict) |
| Remote changed since our base, local `updatedAt` newer | Local wins, written as remote version + 1; conflict recorded |
| Remote changed since our base, remote newer or equal | Remote kept and applied locally; conflict recorded |

Both copies go to `sync_conflicts`; the Home screen shows a banner and **Settings › Sync & sessions** lists each conflict with a *Dismiss* button. An older edit never silently overwrites a newer one. Deletions are tombstones (`deletedAt`) and follow the same rule.

Limitation: last-writer-wins uses device clocks (`updatedAt`); a device with a badly wrong clock can win or lose unexpectedly.

## Pull

Per collection, query `orderBy(serverUpdatedAt), orderBy(documentId)` after the stored cursor, 300 docs per page. Records still pending locally are skipped (the next push resolves them). Server timestamps avoid client clock skew for the cursor.

## Retries and errors

- Failed push → `attempts + 1`, next attempt after **5 s × 2^(attempts−1), capped at 15 min**.
- Network error → cycle stops (`offline`).
- Expired/revoked session (`auth/user-token-expired`, `unauthenticated`, …) → cycle stops, Home shows *Your session expired … Sign in*. Local data is kept.
- Other errors (e.g. `permission-denied`) → cycle stops with `error`, data stays queued.

## Offline sign-in behaviour

- A user who signed in before is restored by Firebase from SecureStore even offline, and can use all local data.
- A new sign-in always needs the network; offline mode cannot bypass authentication.

## Sign-out, guest exit, account deletion

- **Sign out:** if the outbox is not empty, the user is warned (with a *Sync now* option). Then the local DB, its key, local receipt files, PIN and scheduled notifications are wiped (`wipeScope` in `src/contexts/dataRegistry.ts`).
- **Guest:** the guest DB is wiped when leaving guest mode and at every app start (guest sessions never survive a restart). Guest data is never merged into an account.
- **Delete account:** server data first; local wipe only after the server call succeeds.

## Tests

- `tests/syncEngine.test.ts` — engine logic with in-memory fakes (offline → online, idempotency, backoff, tombstones, conflicts, mid-flight edits, expired session).
- `tests-rules/sync.integration.test.ts` — real engine + real `FirestoreRemote` against the emulator with production rules (all entity payloads accepted, second-device pull, concurrent edit, denied writes stay queued).

Next: [22 — Testing](22-testing.md)
