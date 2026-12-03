# 5. Running the application locally

Spendy **does not run in Expo Go** — it uses native modules (Google Sign-In, SQLCipher, Apple Authentication, DateTimePicker) that Expo Go does not contain. You need a development build of your own, made once and reused while you edit JavaScript.

```mermaid
flowchart LR
  A[npm install] --> B[.env configured]
  B --> C{Build the dev client}
  C -->|local| D[npm run android / npm run ios]
  C -->|cloud| E[eas build --profile development]
  D --> F[npm run start:dev-client]
  E --> F
  F --> G[Edit code → Fast Refresh]
```

## Option A — local native build (fastest loop)

**What:** generates `android/`/`ios/` (Continuous Native Generation), compiles, installs on an emulator/simulator/connected device and starts Metro.
**Where:** project root.

Android (Windows / macOS / Linux, needs Android Studio + an emulator or USB device):

```bash
npm run android
```

iOS (**macOS only**, needs Xcode):

```bash
npm run ios
```

**Success:** Gradle/Xcode build finishes (`BUILD SUCCESSFUL` / `Build Succeeded`), the app installs, and Metro prints `Logs for your project will appear below.` The Spendy splash, then onboarding, appears.

The first build takes several minutes. `android/` and `ios/` are generated and git-ignored — never edit them by hand; change `app.config.ts` instead and rebuild.

**Common errors**

| Error | Fix |
|---|---|
| `SDK location not found` | Set `ANDROID_HOME` ([prerequisites](02-prerequisites.md)). |
| `No Android connected device found` | Start an emulator in Android Studio › Device Manager, or connect a device with USB debugging on. |
| `CocoaPods could not find compatible versions` | `cd ios && pod repo update && cd ..`, then rerun. |
| Changes to `app.config.ts` / plugins not applied | Rerun `npm run android` / `npm run ios` (rebuild), or `npx expo prebuild --clean` first. |

## Option B — cloud development build

Build once with EAS ([Expo development builds](06-expo-development-builds.md)), install it on the device, then each day only start Metro:

```bash
npm run start:dev-client
```

**Where:** project root. **OS:** all. **Success:** a QR code and `› Metro waiting on exp+spendy://…`. Scan the QR code with the development build (or the camera on iOS) — the app loads your local JavaScript.

**Errors:** the device can't connect → phone and computer must be on the same network; try `npx expo start --dev-client --tunnel`.

## Useful flags

| Command | Purpose |
|---|---|
| `npx expo start --clear` | Clear the Metro cache (after `.env` changes). |
| `npm start` | Same as `expo start`; press `a`/`i` to open the dev build on an emulator/simulator. |
| `npm run web` | Starts the web target. **Not supported for Spendy** (SQLCipher, SecureStore and Google Sign-In are native-only); expect failures. |

## First run checklist

1. Onboarding → **Get started** → Welcome screen.
2. Tap **Continue as Guest** — works without any cloud setup. You should see demo data on the Home dashboard.
3. With Firebase and Google OAuth configured ([Firebase project](09-firebase-project.md), [Google OAuth](11-google-oauth.md)), tap **Continue with Google**.

Next: [Expo development builds](06-expo-development-builds.md)
