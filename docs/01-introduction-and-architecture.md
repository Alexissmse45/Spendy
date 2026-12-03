# 1. Introduction and architecture

Spendy is an offline-first personal finance app for Android and iOS ("Know where your money goes."). Users record expenses and income, plan scheduled/recurring payments, set monthly budgets, view analytics, attach receipt photos, and get local reminders. Signed-in users sync to the cloud; guests explore with temporary demo data.

## Technology

| Layer | Technology |
|---|---|
| App framework | Expo SDK 58, React Native 0.88, TypeScript |
| Navigation | Expo Router (file-based routes in `src/app/`) |
| Local database | `expo-sqlite` with SQLCipher encryption (one DB file per identity) |
| Cloud database | Cloud Firestore (Firebase JS SDK 13) |
| Authentication | Firebase Auth + native Google Sign-In (`@react-native-google-signin/google-signin` v17); Sign in with Apple on iOS |
| Backend | Firebase Cloud Functions (2nd gen, region `asia-southeast1`) in `functions/` |
| Images | Cloudinary, signed uploads (signature produced by a Cloud Function) |
| Animation | React Native Reanimated 4, Lottie (`assets/animations/success.json`) |
| Charts | Custom `react-native-svg` charts (`src/components/charts/Charts.tsx`) |
| Notifications | `expo-notifications` (local notifications only) |
| Builds | EAS Build (`eas.json`) |

## High-level architecture

```mermaid
flowchart LR
  subgraph Device
    UI[Screens<br/>src/app] --> Ctx[Contexts<br/>Session / Data / Lock]
    Ctx --> Actions[Domain actions<br/>src/features]
    Actions --> Repo[LocalDatabase<br/>src/database/repositories]
    Repo --> SQLite[(Encrypted SQLite<br/>per user / guest)]
    Repo --> Outbox[(sync_outbox)]
    Sync[SyncEngine] --> Outbox
    Sync --> Repo
  end
  Sync -- transactions + pulls --> FS[(Cloud Firestore<br/>users/uid/...)]
  Ctx -- sign-in --> Auth[Firebase Auth]
  Ctx -- callable --> CF[Cloud Functions]
  CF -- sign / delete --> CL[(Cloudinary)]
  Ctx -- signed upload --> CL
```

Key principles:

1. **Local first.** Every change is written to SQLite and queued in `sync_outbox` in the same SQLite transaction. The UI never waits for the network.
2. **Sync is a separate, testable engine** (`src/services/synchronization/syncEngine.ts`) behind two interfaces: `LocalStore` (implemented by `LocalDatabase`) and `RemoteStore` (implemented by `FirestoreRemote`). See [Offline sync](21-offline-sync.md).
3. **Idempotent IDs.** Record IDs are UUIDs generated on the device and reused as Firestore document IDs, so retries can never create duplicates.
4. **Separate identities.** Guests use `spendy-guest.db`; each account uses `spendy-user-<uid>.db`. Guest data is deleted on exit and on app start; it never touches Firebase.
5. **Secrets stay server-side.** The Cloudinary API secret lives only in Firebase Secret Manager. The app holds only public `EXPO_PUBLIC_*` values.

## Source layout

```text
spendy/
├── src/
│   ├── app/                  Expo Router routes ((auth), (tabs), transaction, expenses, budget, settings)
│   ├── components/           common UI, charts, forms, transactions, security (LockScreen)
│   ├── constants/            app.ts (credits), config.ts (env), defaults.ts (categories etc.)
│   ├── contexts/             SessionContext, DataContext, LockContext, dataRegistry
│   ├── database/             migrations, entity mappings (entities.ts), sqlite connection, LocalDatabase
│   ├── features/             finance calculations, scheduling rules, data actions, guest demo seed
│   ├── hooks/                useFinance, useStatusColor
│   ├── services/             auth, firebase, cloudinary, notifications, security, export, synchronization
│   ├── theme/                colours + ThemeProvider (light / dark / system)
│   ├── types/                domain models
│   ├── utils/                money, dates, errors, logger, id
│   └── validation/           form validators
├── functions/                Cloud Functions (TypeScript)
├── tests/                    Jest unit tests (no Firebase needed)
├── tests-rules/              Firestore rules + sync integration tests (need the emulator)
├── assets/                   icons, splash, branding, Lottie animation
├── firestore.rules, firestore.indexes.json, firebase.json
├── app.config.ts, eas.json, .env.example
```

## Authentication flow

```mermaid
sequenceDiagram
  participant U as User
  participant App
  participant G as Google / Apple
  participant FA as Firebase Auth
  participant FS as Firestore
  U->>App: Continue with Google
  App->>G: Native account picker
  G-->>App: ID token
  App->>FA: signInWithCredential(idToken)
  FA-->>App: User (token verified by Firebase)
  App->>App: Reject if !emailVerified
  App->>FS: setDoc users/{uid} (profile only)
  App->>App: Open spendy-user-{uid}.db, seed defaults, start sync
```

Sessions are persisted by Firebase through a SecureStore-backed adapter (`src/services/firebase/secureAuthStorage.ts`), so a previously signed-in user can open the app offline. A brand-new sign-in always needs the network.

## What has been verified

In the development session that produced this project:

- `npm test` — 85 tests pass: unit tests (money, dates, calculations, scheduling, validation, sync engine) plus SQLite persistence tests on a real SQLite engine.
- `npm run typecheck`, `npm run lint`, `npm run doctor` (20/20 checks) — clean.
- `npx expo export` for Android and iOS — both bundles compiled.
- `npm run test:functions` — functions build and 3 Node tests pass.
- `npm run test:rules` — 22 Security Rules tests and 4 sync integration tests passed against the Firestore emulator.

**Not yet verified:** running on a physical device, emulator or simulator; real Google/Apple sign-in; real Cloudinary uploads; deployment to a real Firebase project; EAS builds. See [Known limitations](known-limitations.md).

Next: [Prerequisites](02-prerequisites.md)
