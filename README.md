<p align="center">
  <img src="assets/branding/spendy-logo-512.png" width="120" alt="Spendy logo — leather wallet with Philippine sun" />
</p>

<h1 align="center">Spendy</h1>
<p align="center"><em>Know where your money goes.</em></p>
<p align="center">Offline first personal project finance for Android and iOS · Expo SDK 58 · Firebase · Cloudinary<br/>Made by <strong>@alexis2026</strong></p>

---

Spendy is a personal finance app for tracking expenses and income, planning bills, setting budgets and seeing where your money goes. It keeps working with no signal: every change is saved on the phone first and synced to the cloud when the connection returns.

> **New here?** Start with the **[Quick start](docs/00-quick-start.md)**. It gets the app running with guest mode in about 15 minutes, and the cloud features follow step by step.

## Contents

1. [Features](#features)
2. [Technology stack](#technology-stack)
3. [Architecture](#architecture)
4. [Repository layout](#repository-layout)
5. [Getting started](#getting-started)
6. [Scripts](#scripts)
7. [Environment variables](#environment-variables)
8. [Verification status](#verification-status)
9. [Documentation index](#documentation-index)
10. [Credits](#credits)

## Features

| Area | What works |
|---|---|
| **Accounts** | Continue with Google (Firebase Auth, verified email required), Sign in with Apple on iOS, and a Guest mode with temporary demo data that is never uploaded and is deleted on exit. Includes logout and permanent account deletion. |
| **Transactions** | Add, edit and delete expenses and income. Amounts are stored as integer centavos. Includes categories (13 expense and 7 income defaults, plus your own), payment methods (Cash, GCash, Maya, Bank Transfer, Debit, Credit, Other, plus your own), search and filters. A double tap on Save can't create a duplicate. |
| **Receipts** | Take a photo or pick one, then preview, replace, remove or view it. Uploads use **signed** Cloudinary requests, and the secret stays in a Cloud Function. If an upload fails, the image is kept on the device and retried. |
| **Planning** | Scheduled and recurring payments (daily, weekly, monthly, yearly, every N, optional end date). Statuses are Upcoming, Due soon, Overdue, Paid and Cancelled. *Mark as paid* is idempotent and creates the next occurrence. Projected balance is shown separately from available balance. |
| **Budgets** | An overall budget plus per-category monthly budgets, progress bars and custom alert thresholds (default 50/75/90/100%). |
| **Analytics** | Week, month, year or custom range. Shows totals, net cash flow, a category donut, daily trend, a 6-month comparison, top category and savings progress. Charts have tap tooltips. Export to CSV and PDF. |
| **Notifications** | Local reminders 1 week, 3 days or 1 day before, or on the due date. Also overdue alerts, budget threshold alerts and an optional weekly check-in. Amounts are hidden by default. Permission is asked only when you opt in. |
| **Offline-first** | Encrypted SQLite (SQLCipher) as the source of truth, an outbox queue, idempotent pushes, tombstones, versioned conflict detection, and retry with backoff. A sync indicator shows the state. |
| **Privacy & security** | Hide-balances toggle, PIN (salted hash with lockout), fingerprint or Face ID, a separately protected Financial Overview, Firestore rules that allow owner-only access, and session tokens kept in the Keychain or Keystore. |
| **Design** | Brand palette from the wallet logo, Light / Dark / Follow-system themes (applied instantly and remembered), Reanimated micro-interactions, a Lottie success animation, and accessible labels. |
| **Credits** | **Settings › Credits** shows the developer (@alexis2026), brand, services and open-source licenses. |

## Technology stack

- **App:** React Native 0.88, Expo SDK 58, TypeScript, Expo Router (`src/app`), StyleSheet design system
- **Data:** Expo SQLite (SQLCipher), Cloud Firestore, custom sync engine (`src/services/synchronization`)
- **Auth:** Firebase Authentication with `@react-native-google-signin/google-signin` and `expo-apple-authentication`
- **Backend:** Cloud Functions for Firebase (2nd gen, Node 22, region `asia-southeast1`), Firestore Security Rules
- **Images:** Cloudinary signed uploads
- **UI:** React Native Reanimated 4, Gesture Handler, Lottie, react-native-svg (custom charts), Expo Notifications
- **Build:** EAS Build and Submit

## Architecture

```mermaid
flowchart LR
  subgraph Device
    UI[Screens<br/>src/app] --> Ctx[DataContext<br/>actions + state]
    Ctx --> Repo[LocalDatabase<br/>SQLite + SQLCipher]
    Repo --> Outbox[(sync_outbox)]
    Ctx --> Engine[SyncEngine]
    Engine --> Outbox
    Ctx --> Up[Upload queue]
  end
  Engine <-->|transactions + versioned writes| FS[(Cloud Firestore<br/>users/uid/...)]
  Up -->|1. get signature| CF[Cloud Function<br/>getCloudinarySignature]
  Up -->|2. signed upload| CL[(Cloudinary)]
  UI -->|Google / Apple| Auth[Firebase Auth]
  FS -. Security Rules: owner only .- Auth
```

Every write goes to SQLite and the outbox in one transaction. The `SyncEngine` pushes when you're online and then pulls changes made on other devices. Details are in [Offline sync](docs/21-offline-sync.md) and [Architecture](docs/01-introduction-and-architecture.md).

## Repository layout

```text
spendy/
├── src/
│   ├── app/                 Expo Router: (auth) signed-out screens; (app) = tabs, transaction, expenses, budget, settings
│   ├── components/          common UI, charts, forms, transactions, security (lock screen)
│   ├── contexts/            Session, Data (offline-first actions), Lock
│   ├── database/            migrations, entity mappings, LocalDatabase repository, SQLCipher connection
│   ├── features/            finance calculations, scheduling rules, domain actions, guest demo data
│   ├── services/            firebase, auth, cloudinary, notifications, synchronization, export, security
│   ├── hooks/ theme/ types/ utils/ validation/ constants/
├── functions/               Cloud Functions (TypeScript)
├── tests/                   unit and SQLite persistence tests (Jest)
├── tests-rules/             Firestore rules and sync integration tests (emulator)
├── docs/                    full developer documentation
├── assets/                  icon, splash, branding, Lottie animation
├── firestore.rules  firestore.indexes.json  firebase.json  .firebaserc.example
├── app.config.ts  eas.json  .env.example
```

## Getting started

**Requirements:** Node.js 22.13+ (tested with Node 24), Git, and an Android device or emulator, or an iPhone or simulator on macOS. Spendy uses native modules, so it runs in a **development build**, **not Expo Go**. See [Prerequisites](docs/02-prerequisites.md).

```bash
# 1. Clone and install (any OS, run in the folder where you keep projects)
git clone <your-repository-url> spendy
cd spendy
npm install

# 2. Create your env file. Guest mode works without filling anything in.
cp .env.example .env          # macOS / Linux / Git Bash
# copy .env.example .env      # Windows cmd
# Copy-Item .env.example .env # Windows PowerShell

# 3. Build and launch a development build on a connected Android device or emulator
npm run android               # or: npm run ios   (macOS + Xcode only)
```

Without Firebase settings the welcome screen shows that cloud sign-in isn't configured, and **Continue as Guest** works fully offline. To turn on Google sign-in, sync and receipt uploads, follow the setup guides in order:

[Firebase project](docs/09-firebase-project.md) → [Authentication](docs/10-firebase-authentication.md) → [Google OAuth](docs/11-google-oauth.md) → [Firestore](docs/12-firestore-setup.md) → [Security Rules](docs/14-firestore-security-rules.md) → [Cloud Functions](docs/16-cloud-functions.md) → [Cloudinary](docs/17-cloudinary-setup.md)

## Scripts

All commands run in the project root unless noted. They work on Windows, macOS and Linux.

| Command | What it does |
|---|---|
| `npm start` | Starts the Metro dev server (`expo start`). |
| `npm run start:dev-client` | Starts Metro for an installed development build. |
| `npm run android` / `npm run ios` | Builds the native app locally and runs it (`expo run:*`). Needs Android Studio or Xcode. |
| `npm test` | Runs unit and SQLite persistence tests (Jest). |
| `npm run test:coverage` | Runs the same tests with a coverage report. |
| `npm run test:rules` | Runs Firestore Security Rules and sync integration tests in the emulator. Needs the global `firebase` CLI and Java 11+. |
| `npm run test:functions` | Builds the Cloud Functions and runs their tests. Run `npm --prefix functions install` once first. |
| `npm run emulators` | Starts the Firebase Emulator Suite (Auth, Firestore, Functions). |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint checks. |
| `npm run doctor` | Runs `expo-doctor` dependency checks. |

Building and publishing use EAS: `npx eas-cli@latest build --profile preview|production`. See [Android builds](docs/24-android-builds.md) and [iOS builds](docs/25-ios-builds.md).

## Environment variables

`.env.example` lists every variable with a placeholder. In short:

| Where | Variables |
|---|---|
| **Client** (bundled into the app, public) | `EXPO_PUBLIC_FIREBASE_*` (6 values), `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_USE_FIREBASE_EMULATORS`, `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST` |
| **Build time** (`app.config.ts`) | `GOOGLE_IOS_URL_SCHEME`, `SPENDY_IOS_BUNDLE_ID`, `SPENDY_ANDROID_PACKAGE`, `EAS_PROJECT_ID`, `EXPO_OWNER` |
| **Backend** (Cloud Functions) | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_UPLOAD_PRESET` in `functions/.env`; `CLOUDINARY_API_SECRET` in **Secret Manager** |

No secret belongs in an `EXPO_PUBLIC_*` variable. Where each value comes from is covered in [Environment configuration](docs/04-environment-configuration.md).

## Verification status

What was **actually run** during development, and the result:

| Check | Result |
|---|---|
| `npm test`: unit tests (money, dates, calculations, scheduling, validation, sync engine) and SQLite persistence tests on a real SQLite engine | ✅ 85 passed |
| `npm run test:rules`: Firestore rules (22) and sync integration with the real engine and rules (4), in the Firestore emulator | ✅ 26 passed |
| `npm run test:functions`: Cloudinary signing parameter tests | ✅ 3 passed |
| `npm run typecheck`, `npm run lint`, `npm run doctor` | ✅ clean, 20/20 doctor checks |
| `npx expo export --platform android --platform ios` (Metro bundles both platforms) | ✅ succeeded |

**Not verified yet:** running on a physical device, emulator or simulator; real Google or Apple sign-in; real Cloudinary uploads; deploying to a real Firebase project; EAS builds; store submission. These need your accounts and credentials. The manual QA checklist is in [Testing](docs/22-testing.md), and open items are in [Known limitations](docs/known-limitations.md).

## Documentation index

| # | Guide | # | Guide |
|---|---|---|---|
| 00 | [Quick start](docs/00-quick-start.md) | 17 | [Cloudinary setup](docs/17-cloudinary-setup.md) |
| 01 | [Introduction & architecture](docs/01-introduction-and-architecture.md) | 18 | [Cloudinary upload presets](docs/18-cloudinary-upload-presets.md) |
| 02 | [Prerequisites](docs/02-prerequisites.md) | 19 | [Secure image uploads](docs/19-secure-image-uploads.md) |
| 03 | [Installation](docs/03-installation.md) | 20 | [SQLite](docs/20-sqlite.md) |
| 04 | [Environment configuration](docs/04-environment-configuration.md) | 21 | [Offline-first sync](docs/21-offline-sync.md) |
| 05 | [Running locally](docs/05-running-locally.md) | 22 | [Testing](docs/22-testing.md) |
| 06 | [Expo development builds](docs/06-expo-development-builds.md) | 23 | [Physical device testing](docs/23-device-testing.md) |
| 07 | [Android setup](docs/07-android-setup.md) | 24 | [Android APK & AAB builds](docs/24-android-builds.md) |
| 08 | [iOS setup](docs/08-ios-setup.md) | 25 | [iOS builds](docs/25-ios-builds.md) |
| 09 | [Firebase project](docs/09-firebase-project.md) | 26 | [TestFlight](docs/26-testflight.md) |
| 10 | [Firebase Authentication](docs/10-firebase-authentication.md) | 27 | [Google Play publishing](docs/27-google-play.md) |
| 11 | [Google OAuth (Android & iOS)](docs/11-google-oauth.md) | 28 | [App Store publishing](docs/28-app-store.md) |
| 12 | [Firestore setup](docs/12-firestore-setup.md) | 29 | [Production configuration](docs/29-production-config.md) |
| 13 | [Firestore data model](docs/13-firestore-data-model.md) | 30 | [Security](docs/30-security.md) |
| 14 | [Security Rules](docs/14-firestore-security-rules.md) | 31 | [Troubleshooting](docs/31-troubleshooting.md) |
| 15 | [Firebase Emulator Suite](docs/15-firebase-emulators.md) | 32 | [User guide](docs/32-user-guide.md) |
| 16 | [Cloud Functions](docs/16-cloud-functions.md) | — | [Known limitations](docs/known-limitations.md) |

**Costs to know about:** the Firebase **Blaze** (pay-as-you-go) plan is required to deploy Cloud Functions and use Secret Manager. Other costs are the Apple Developer Program (US$99 per year), the Google Play developer account (US$25 one-time), and the Expo EAS free tier, which has monthly build limits. Cloudinary's free tier is enough for development.

## Credits

**Spendy** is designed and developed by **[@alexis2026](#credits)** © 2026.

- Brand identity: the leather wallet and Philippine sun mark (`assets/branding/`)
- Built with Expo, React Native, Firebase and Cloudinary, plus open-source libraries listed in the app under **Settings › Credits**
- Engineering assistance: Claude Code (Anthropic)

> The app icon in `assets/` was cropped and upscaled from a low-resolution reference image. Replace `assets/icon.png`, `assets/splash-icon.png`, `assets/android-icon-foreground.png` and `assets/branding/spendy-logo-512.png` with the original high-resolution artwork (1024×1024 PNG) before publishing.
