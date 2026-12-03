# 22 — Unit and integration testing

## Test suites

| Suite | Location | Command | Needs |
|---|---|---|---|
| Unit + persistence tests | `tests/` | `npm test` | Node only |
| Security Rules + sync integration | `tests-rules/` | `npm run test:rules` | Firebase CLI + Java 11+ |
| Cloud Functions unit tests | `functions/src/*.test.ts` | `npm run test:functions` | `functions/` dependencies installed |
| Typecheck | — | `npm run typecheck` | — |
| Lint | — | `npm run lint` | — |
| Expo config/dependency check | — | `npm run doctor` | network (downloads expo-doctor) |

### What has been verified (at the time of writing)

- 85 tests pass (`npm test`): 66 unit tests plus 19 SQLite persistence tests (`tests/persistence.test.ts`, real migrations + repository + domain actions on Node's built-in SQLite).
- 26 emulator tests pass (`npm run test:rules`): 22 Security Rules tests + 4 sync integration tests.
- 3 Cloud Functions tests pass (`npm run test:functions`).
- `npm run typecheck`, `npm run lint` and `npm run doctor` report no issues.
- `npx expo export --platform android --platform ios` bundled successfully.

**Not yet verified:** running on a physical device or emulator, real Google/Apple sign-in, real Cloudinary uploads, a real Firebase deployment, EAS builds and store submission. The manual checklist below has **not been executed**.

## 1. Unit tests

**What it does:** runs Jest with the `jest-expo` preset over `tests/**/*.test.ts(x)`.
**Directory:** project root · **OS:** Windows, macOS, Linux

```bash
npm test
```

Success:

```
Test Suites: N passed, N total
Tests:       NN passed, NN total
```

Files:

| File | Covers |
|---|---|
| `tests/money.test.ts` | Parsing to centavos, no float drift, formatting, hidden amounts |
| `tests/calculations.test.ts` | Available/projected balance, monthly totals, budgets, thresholds, category/daily/monthly totals, savings |
| `tests/scheduling.test.ts` | Due soon/overdue, recurrence incl. month-end clamping, deterministic IDs, reminders |
| `tests/validation.test.ts` | Transaction/scheduled form validation, thresholds, PIN rules |
| `tests/syncEngine.test.ts` | Offline→online push, idempotency, backoff, tombstones, pull, conflicts, expired session, pull errors |
| other persistence tests in `tests/` | Local database behaviour |

Variants: `npm run test:watch`, `npm run test:coverage` (writes `coverage/`, git-ignored).

Common errors: `Cannot find module '@/…'` → run from the project root (the `@/` alias is configured in `package.json` › `jest.moduleNameMapper`).

## 2. Security Rules and sync integration tests

**What it does:** starts the Firestore emulator, loads `firestore.rules`, runs `jest --config jest.rules.config.js` over `tests-rules/`, then stops the emulator.
**Directory:** project root · **OS:** Windows, macOS, Linux
**Requires:** Firebase CLI on your PATH (`npm install -g firebase-tools`) and **Java 11 or newer** (`java -version`). No Firebase project or login is needed — it uses the demo project `demo-spendy-rules`.

```bash
npm run test:rules
```

Success:

```
Test Suites: 2 passed, 2 total
Tests:       26 passed, 26 total
+  Script exited successfully (code 0)
```

`tests-rules/firestore.rules.test.ts` checks ownership, guest/anonymous denial, verified email, field validation, Cloudinary URL/public_id checks, `syncVersion` +1 enforcement, soft deletes, profile shape.
`tests-rules/sync.integration.test.ts` runs the real `SyncEngine` + `FirestoreRemote` against the emulator.

Common errors:

| Error | Fix |
|---|---|
| `firebase: command not found` / `'firebase' is not recognized` | `npm install -g firebase-tools`, or run `npx firebase-tools@latest emulators:exec --only firestore --project demo-spendy-rules "npx jest --config jest.rules.config.js"` |
| `Could not spawn java -version` | Install a JDK/JRE 11+ (e.g. Eclipse Temurin) and reopen the terminal |
| `Port 8080 is not open` | Stop whatever uses port 8080 or change `emulators.firestore.port` in `firebase.json` |

## 3. Cloud Functions tests

**Directory:** project root · **OS:** any

```bash
npm --prefix functions install
npm run test:functions
```

Builds `functions/` with `tsc` and runs `node --test lib/cloudinaryParams.test.js`. Success: `ℹ pass 3  ℹ fail 0`.

## 4. Manual QA checklist (not yet executed)

Run on a development build (see [23-device-testing.md](23-device-testing.md)). Tick each item.

**Authentication**
- [ ] Continue with Google → dashboard shows your first name.
- [ ] Cancel the Google picker → no error banner.
- [ ] Kill and reopen the app → still signed in (also in airplane mode).
- [ ] Sign in with Apple (iOS).
- [ ] Log out → returns to welcome; signing back in restores data from cloud.
- [ ] Log out with unsynced changes (offline) → warning shown.
- [ ] Continue as Guest → demo banner, sample data; leave guest mode → data gone; restart app → no guest data.
- [ ] Delete account → re-auth prompt → account and Firestore data gone.

**Transactions**
- [ ] Add expense, add income, edit, delete.
- [ ] Amount `0`, empty, `1.234`, letters → field errors.
- [ ] Missing category → highlighted.
- [ ] Rapid double-tap on Save → one record.
- [ ] Search and filters on Transactions tab.

**Calculations**
- [ ] Set starting balance → available balance = starting + income − expenses.
- [ ] Use *Current balance* mode → available balance equals the typed value.
- [ ] Scheduled unpaid items reduce *Projected*, not *Available*.
- [ ] Mark as paid → available drops by the amount; recurring item creates next occurrence; marking again impossible.
- [ ] Budget percentages and remaining amounts match manual math.

**Offline**
- [ ] Airplane mode: add/edit/delete transactions, budgets, scheduled payments → pill shows *Offline · N pending*.
- [ ] Turn network on → pill returns to *Synced*; Firestore shows the records once.
- [ ] Edit the same transaction on two devices → conflict banner + entry in Sync screen.

**Images**
- [ ] Attach receipt online → *Uploaded to cloud*.
- [ ] Attach offline → *Saved on device*; goes online → uploads.
- [ ] Wrong Cloudinary config → *Upload failed · kept on device*; *Retry upload* works after fixing.
- [ ] Replace and remove receipt.
- [ ] Permission denied for camera/photos → explanatory alert.

**UI**
- [ ] Light, Dark, Follow System switch instantly and persist after restart.
- [ ] Charts readable in both themes.
- [ ] Small phone (e.g. 360×640) and large phone layouts; font scaling at 150%.
- [ ] TalkBack/VoiceOver read buttons and amounts.

Next: [23 — Physical device testing](23-device-testing.md)
