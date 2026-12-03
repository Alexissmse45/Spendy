# 6. Expo account, EAS CLI and development builds

## 1. Create an Expo account

1. Go to https://expo.dev/signup and create an account (free).
2. Optional: create an organisation (expo.dev › your avatar › **Create organization**) if a team will own the app.

**What you should see:** the expo.dev dashboard with "Projects".

## 2. Log in with EAS CLI

**What:** authenticates the CLI. **Where:** project root. **OS:** all.

```bash
npx eas-cli@latest login
npx eas-cli@latest whoami
```

**Success:** `Logged in as <username>` and `whoami` prints your username.

## 3. Link the project

**What:** creates the project on expo.dev and returns a Project ID. **Where:** project root.

```bash
npx eas-cli@latest init
```

Because Spendy uses a dynamic `app.config.ts`, EAS cannot write the ID into it. Copy the printed Project ID into `.env`:

```
EAS_PROJECT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
EXPO_OWNER=<your-username-or-org>
```

**Success:** `✔ Created @owner/spendy` (or "linked"). `app.config.ts` then exposes `extra.eas.projectId`.

**Errors:** "Cannot automatically write to dynamic config" — expected; set `EAS_PROJECT_ID` manually as above.

## 4. Build profiles (`eas.json`)

| Profile | Purpose | Output |
|---|---|---|
| `development` | Dev client for physical devices | Android APK, iOS device build (internal distribution) |
| `development-simulator` | Dev client for iOS Simulator | `.app` for the simulator |
| `preview` | Internal testing of a release-like build | Android APK, iOS ad-hoc |
| `production` | Store builds, auto-incremented build numbers (`appVersionSource: remote`) | Android **AAB**, iOS IPA |

Each profile sets `"environment"` (`development`, `preview`, `production`) so EAS environment variables are injected ([environment configuration](04-environment-configuration.md)).

## 5. Build a development client

**What:** compiles the native app in Expo's cloud. **Where:** project root. **OS:** all (iOS builds do not need a Mac).

```bash
# Android device or emulator
npx eas-cli@latest build --profile development --platform android

# iOS physical device (requires Apple Developer Program membership)
npx eas-cli@latest build --profile development --platform ios

# iOS Simulator (no Apple membership needed)
npx eas-cli@latest build --profile development-simulator --platform ios
```

**Success:** a build URL on expo.dev, then `✔ Build finished` with an install link / QR code.

For an iOS device you'll first be asked to register the device:

```bash
npx eas-cli@latest device:create
```

Open the printed link on the iPhone and install the profile. Then rerun the build.

**Common errors**

| Error | Fix |
|---|---|
| "You have reached the limit of builds" | Free-tier monthly limit; wait, upgrade, or build locally (`npm run android`/`ios`). |
| Apple credential prompts fail | You need an Apple Developer Program account (paid). Answer "yes" to let EAS manage certificates and profiles. |
| Google sign-in works locally but not in EAS build | EAS uses a different signing key → add its SHA-1 to Firebase ([Google OAuth](11-google-oauth.md)). |
| `EXPO_PUBLIC_*` empty in the build | Variables are not in EAS env for that environment. |

## 6. Credentials

EAS can generate and store your Android keystore and iOS certificates/profiles.

```bash
npx eas-cli@latest credentials
```

Choose the platform and profile to view or manage. For Android, this screen shows the **SHA-1 and SHA-256 fingerprints** you need for Google Sign-In.

## 7. Daily development

Install the development build once, then:

```bash
npm run start:dev-client
```

Rebuild only when you change native configuration (`app.config.ts`, plugins, or add a package with native code).

## 8. Distribution

- Internal builds (`development`, `preview`) are shared via the install link on expo.dev.
- Store builds: see [Android builds](24-android-builds.md), [iOS builds](25-ios-builds.md), [TestFlight](26-testflight.md).

Next: [Android setup](07-android-setup.md)
