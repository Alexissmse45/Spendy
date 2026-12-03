# 14. Firebase Security Rules

File: `firestore.rules` (project root). Deployed with `firebase deploy --only firestore:rules`.

## What the rules enforce

| Rule | Effect |
|---|---|
| Ownership | `users/{uid}` and everything under it is readable/writable only when `request.auth.uid == uid`. |
| No guests | Unauthenticated requests are denied. Anonymous Firebase users are denied too (`sign_in_provider != 'anonymous'`). Guest mode never authenticates with Firebase. |
| Verified email | Creates/updates require `email_verified == true`. |
| Allowed collections | Only `transactions`, `categories`, `paymentMethods`, `budgets`, `scheduledExpenses`, `financialSettings`. Anything else (and any path outside `users/`) is denied. |
| Schema | `keys().hasOnly([...])` per collection; types, enums, money range (`int`, > 0, ≤ 99,999,999,999), `YYYY-MM-DD` dates, `#RRGGBB` colours, string lengths, document-ID fields must equal the document ID. |
| Images | `receiptURL`/`attachmentURL` must be `https://res.cloudinary.com/...`; `receiptPublicId`/`attachmentPublicId` must start with `spendy/{uid}/` (users cannot reference someone else's image). |
| Versioning | Create: `syncVersion >= 1`. Update: `syncVersion == previous + 1`. Stale or skipped versions are rejected. |
| Server time | `serverUpdatedAt == request.time` (clients cannot backdate). |
| Profile | `users/{uid}` may contain only profile fields — no salary or balances. |
| Delete | Owners may hard-delete (used by account deletion); normal deletes are soft (tombstones) and validated as updates. |

## Test the rules locally

The rules are covered by `tests-rules/firestore.rules.test.ts` (22 tests) and `tests-rules/sync.integration.test.ts` (4 tests: the real sync engine and Firestore adapter pushing/pulling every entity type through these rules). Both run on the Firestore emulator.

**What:** starts the Firestore emulator, runs the tests, stops the emulator. **Where:** project root. **OS:** all. **Needs:** Firebase CLI installed globally and **Java 11+** on `PATH`.

```bash
npm run test:rules
```

**Success:**
```
Test Suites: 2 passed, 2 total
Tests:       26 passed, 26 total
+ Script exited successfully (code 0)
```

These 26 tests passed in the development session. "PERMISSION_DENIED" lines may appear in logs: those are the expected denials being asserted.

**Common errors**

| Error | Fix |
|---|---|
| `Could not spawn java -version` | Install Java 11+ and reopen the terminal. |
| `firebase: command not found` | `npm install -g firebase-tools`. |
| Port 8080 in use | Stop the other process or change `emulators.firestore.port` in `firebase.json`. |

## Deploy

```bash
firebase deploy --only firestore:rules
```

**Where:** project root. **Success:** `✔ firestore: released rules firestore.rules to cloud.firestore`.

## Verify in the console

Firestore Database › **Rules** tab shows the deployed text and its publish time. Use the **Rules Playground**:

1. Location `/users/<your-uid>/transactions/test`, type **get**, Authenticated, provider `google.com`, UID `<your-uid>` → **Allowed**.
2. Change the path to another UID → **Denied**.
3. Unauthenticated → **Denied**.

## Changing the data model

If you add a field to an entity in `src/database/entities.ts`, add it to that collection's `hasOnly([...])` list and validation in `firestore.rules`, add a test, and run `npm run test:rules` before deploying. Otherwise every sync write for that entity will be rejected (records stay queued with status "Sync failed").

Next: [Firebase Emulator Suite](15-firebase-emulators.md)
