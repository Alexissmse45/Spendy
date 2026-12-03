# 23 — Physical device testing

Spendy uses native modules that are **not in Expo Go** (Google Sign-In, SQLCipher, Apple Authentication). You must install a **development build** on the device. Background: [06-expo-development-builds.md](06-expo-development-builds.md).

## Option A — EAS development build (no Android Studio/Xcode needed)

**What it does:** builds an installable development client in the cloud.
**Directory:** project root · **OS:** Windows, macOS, Linux · **Requires:** Expo account (`npx eas-cli@latest login`).

```bash
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios
```

Success: `✔ Build finished` and an install URL/QR code. Android produces an **APK** (`eas.json` › `development.android.buildType = apk`). iOS device builds need an Apple Developer account and the device registered (`npx eas-cli@latest device:create`). Use `--profile development-simulator` for an iOS Simulator build.

Then start Metro for the dev client:

```bash
npm run start:dev-client
```

Open the installed **Spendy** app; it lists the running dev server (same Wi-Fi) or scan the QR code.

## Option B — local build over USB

```bash
npm run android   # expo run:android — needs Android Studio SDK, device with USB debugging
npm run ios       # expo run:ios — macOS + Xcode only
```

**Directory:** project root. Success: the app launches on the connected device. The first run generates `android/`/`ios/` (git-ignored — never edit them by hand).

## Google Sign-In on a device

Google sign-in only works if the **SHA-1** of the signing key used for that build is registered in Firebase (Android) — debug, EAS and Play App Signing keys all differ. See [11-google-oauth.md](11-google-oauth.md) and `DEVELOPER_ERROR` in [31-troubleshooting.md](31-troubleshooting.md).

Get the EAS keystore SHA-1:

```bash
npx eas-cli@latest credentials -p android
```

Choose the build profile → *Keystore* → the SHA-1 fingerprint is printed.

## Testing against the Firebase emulators from a phone

1. Run `npm run emulators` on your computer (listens on `0.0.0.0`, see `firebase.json`).
2. In `.env`: `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true` and `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=<your computer's LAN IP>` (Android emulator: `10.0.2.2`).
3. Restart Metro with `npx expo start --dev-client --clear` so the new values are inlined.
4. Allow ports 9099, 8080, 5001 through your firewall.

Note: real Google sign-in tokens are not accepted by the Auth emulator in the same way as production; use the emulator mainly for Firestore/Functions flows and the Emulator UI (port 4000).

## Device-specific checks

- **Offline:** toggle airplane mode while using the app; confirm the pill changes and data syncs after reconnecting.
- **Notifications:** enable in Settings › Notifications, create a scheduled payment due tomorrow with *On the due date* and *1 day before* reminders; check Android's notification permission prompt (Android 13+) appears only then.
- **Biometrics:** set a PIN, enable fingerprint/Face ID, background the app for over a minute, return → lock screen.
- **Camera/photos:** attach a receipt with both sources; deny permission once to see the explanation.
- **Screen sizes / dark mode / font size:** use the device's accessibility settings.

Record results against the checklist in [22-testing.md](22-testing.md#4-manual-qa-checklist-not-yet-executed).

Next: [24 — Android builds](24-android-builds.md)
