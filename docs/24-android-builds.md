# 24 — Android APK and AAB generation

Builds run on **EAS Build** (Expo's cloud). Free plan: a limited number of builds per month with queue waits; paid plans are faster. Check expo.dev/pricing.

## Build profiles (`eas.json`)

| Profile | Output | Use |
|---|---|---|
| `development` | APK with dev client | Daily development |
| `preview` | APK, internal distribution | Share with testers (install directly) |
| `production` | **AAB** (`app-bundle`), version code auto-incremented | Google Play upload |

`cli.appVersionSource` is `remote`, so EAS stores and increments `versionCode`; the `versionCode: 1` in `app.config.ts` is only the starting point.

## One-time setup

**Directory:** project root · **OS:** Windows, macOS, Linux

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

`init` links the project to expo.dev and prints a project ID. Put it in `EAS_PROJECT_ID` (in `.env` locally and as an EAS environment variable — see [29-production-config.md](29-production-config.md)). `app.config.ts` reads it into `extra.eas.projectId`.

Errors: `Not logged in` → run `login`; `Project slug mismatch` → the `slug` in `app.config.ts` is `spendy`; make sure the expo.dev project uses the same slug and owner (`EXPO_OWNER`).

## Environment variables for cloud builds

`.env` is **not** uploaded to EAS (it's git-ignored). Create the variables on EAS for each environment (`development`, `preview`, `production` — the `environment` field in each `eas.json` profile):

```bash
npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_FIREBASE_API_KEY --value "..." --visibility plaintext
```

Repeat for every variable in `.env.example` (client and build-time sections). Or use expo.dev › project › **Environment variables**. Details in [29-production-config.md](29-production-config.md).

## Build an APK (testers)

```bash
npx eas-cli@latest build --platform android --profile preview
```

**Directory:** project root. On first run EAS asks *Generate a new Android Keystore?* → **Yes** (EAS stores it). Success: `✔ Build finished` with a URL to download the `.apk` and a QR code to install.

After the first build, register the keystore's **SHA-1** in Firebase (Project settings › Android app) — otherwise Google sign-in fails with `DEVELOPER_ERROR`:

```bash
npx eas-cli@latest credentials -p android
```

## Build an AAB (Play Store)

```bash
npx eas-cli@latest build --platform android --profile production
```

Success: a downloadable `.aab`. Upload it via Play Console or `eas submit` ([27-google-play.md](27-google-play.md)).

Google Play re-signs apps with the **Play App Signing key**. After your first upload, copy its SHA-1 from Play Console › *Test and release › App integrity* and add it to Firebase too.

## Local builds (optional)

`npx eas-cli@latest build --platform android --profile preview --local` builds on your machine (macOS/Linux only; needs Android SDK + JDK 17). On Windows use WSL or cloud builds.

## Common errors

| Error | Fix |
|---|---|
| `Build failed: Gradle ... google-signin ...` | Run `npm run doctor`; keep versions installed via `npx expo install` |
| App crashes immediately in release | Missing EAS env vars (Firebase config empty) → the welcome screen shows "Cloud sign-in isn't configured" rather than crashing; check variables for that environment |
| `DEVELOPER_ERROR` on Google sign-in | SHA-1 of this build's keystore not in Firebase; re-download `google-services` is **not** needed (the app uses the JS SDK config) |
| `versionCode already used` | Let EAS manage versions (`autoIncrement`), or bump with `npx eas-cli@latest build:version:set` |

Next: [25 — iOS builds](25-ios-builds.md)
