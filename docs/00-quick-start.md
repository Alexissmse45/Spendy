# Quick start (beginner-friendly)

This guide gets Spendy running on your phone or emulator in **guest mode** first, with no accounts or keys needed. Then it points you to the steps that turn on cloud features. Every command shows what it does, where to run it and what you should see.

> **Time:** about 15–30 minutes for guest mode (the first native build is the slow part), plus about 1–2 hours for the full Firebase, Google and Cloudinary setup.

## 1. Install the tools

| Tool | Why | Check it's installed |
|---|---|---|
| Node.js 22.13 or newer (22 LTS or 24) | runs the tooling and tests | `node -v` prints `v22.13` or higher |
| Git | clones the repo | `git --version` |
| **Android:** Android Studio with an emulator *or* an Android phone with USB debugging | runs the app | `adb devices` lists a device |
| **iOS (macOS only):** Xcode 16+ with a simulator | runs the app | `xcrun simctl list devices` |

Install steps for each OS are in [Prerequisites](02-prerequisites.md).

> **No Android Studio or Mac?** You can build in the cloud with EAS instead. See [Expo development builds](06-expo-development-builds.md).

## 2. Clone and install

**Where:** the folder where you keep projects. **OS:** Windows, macOS or Linux.

```bash
git clone <your-repository-url> spendy
cd spendy
npm install
```

**What it does:** downloads the code and installs the exact dependency versions from `package-lock.json`.
**Success looks like:** `added NNNN packages ... in XXs`. Warnings about `allow-scripts` or `npm audit` are safe to ignore.
**If it fails:** `EACCES` or permission errors on macOS/Linux mean you shouldn't use `sudo`; fix your npm prefix instead. `ERESOLVE` means your Node or npm is too old, so upgrade Node to the current LTS.

## 3. Create your `.env`

**Where:** the project root.

```bash
cp .env.example .env              # macOS / Linux / Git Bash
copy .env.example .env            # Windows cmd
Copy-Item .env.example .env       # Windows PowerShell
```

You can leave the placeholder values for now. With placeholders, the app detects that Firebase isn't configured and offers guest mode only.

## 4. Run the app

**Where:** the project root, with an emulator running or a phone connected.

```bash
npm run android      # Android (Windows, macOS, Linux)
npm run ios          # iOS (macOS only)
```

**What it does:** generates the native project (`android/` or `ios/`), compiles a **development build**, installs it and starts Metro.
**Success looks like:** the build ends with `BUILD SUCCESSFUL` (Android) or `Build Succeeded` (iOS). Then Spendy opens on the onboarding screen with the wallet logo.
**Common errors:**
- `SDK location not found` → set `ANDROID_HOME` (see [Android setup](07-android-setup.md)).
- `No connected devices` → start an emulator in Android Studio's Device Manager, or run `adb devices`.
- `CocoaPods could not find compatible versions` → run `npx pod-install`, then try again (see [iOS setup](08-ios-setup.md)).
- More fixes are in [Troubleshooting](31-troubleshooting.md).

> ⚠️ **Expo Go won't work.** Spendy uses native modules (Google Sign-In, SQLCipher), so it needs the development build that the commands above create.

## 5. Try it as a guest

1. Swipe through onboarding, then tap **Get started**.
2. Tap **Continue as Guest**.
   *What you should see:* the Home dashboard with demo transactions, a balance card, budgets and upcoming bills, plus a banner saying the data is temporary.
3. Tap **+** to add an expense. The donut chart and balance update right away.
4. Open **Profile › Leave guest mode**. All guest data is deleted.

## 6. Turn on cloud features (Google sign-in, sync, receipts)

Follow these in order. Each guide lists the exact console clicks and the values to copy into `.env`.

1. [Create a Firebase project](09-firebase-project.md) and register a Web app. Copy the 6 `EXPO_PUBLIC_FIREBASE_*` values.
2. [Enable Google (and Apple) sign-in](10-firebase-authentication.md).
3. [Configure Google OAuth clients](11-google-oauth.md). You'll need your build's **SHA-1** fingerprint.
4. [Create Firestore](12-firestore-setup.md) and [deploy the Security Rules](14-firestore-security-rules.md).
5. [Set up Cloudinary](17-cloudinary-setup.md) and [deploy the Cloud Functions](16-cloud-functions.md). This needs the Firebase Blaze plan.
6. Rebuild the app (`npm run android` / `npm run ios`) so the new `.env` values and the iOS URL scheme are compiled in.

*What you should see:* **Continue with Google** opens the Google account picker. After you sign in, the sync pill on Home shows **Synced**.

## 7. Check your setup

```bash
npm test             # 85 unit + persistence tests should pass
npm run typecheck    # no output = no type errors
```

Next: [Introduction & architecture](01-introduction-and-architecture.md)
