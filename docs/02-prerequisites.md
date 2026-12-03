# 2. Prerequisites and software installation

## Accounts (and costs)

| Account | Needed for | Cost |
|---|---|---|
| [Expo](https://expo.dev/signup) | EAS Build, credentials, distribution | Free tier has a limited number of cloud builds per month and queue priority limits; paid plans remove them |
| [Firebase / Google Cloud](https://console.firebase.google.com) | Auth, Firestore, Functions | Spark (free) covers Auth + Firestore. **Cloud Functions and Secret Manager require the Blaze (pay-as-you-go) plan** — a billing account is required even if usage stays in the free quota |
| [Cloudinary](https://cloudinary.com/users/register_free) | Receipt and avatar images | Free plan available |
| [Apple Developer Program](https://developer.apple.com/programs/) | iOS devices, TestFlight, App Store, Sign in with Apple | **US$99/year** |
| [Google Play Console](https://play.google.com/console/signup) | Publishing to Google Play | **US$25 one-time** |

You can develop and run the app in **guest mode** with none of these accounts.

## Software

| Tool | Version | Platforms | Notes |
|---|---|---|---|
| Node.js | **22.13 or newer** (22 LTS / 24; developed with Node 24) | Win / macOS / Linux | `npm test` uses Node's built-in `node:sqlite` (22.13+). `functions/` targets the Node 22 runtime on Firebase |
| npm | bundled with Node | all | |
| Git | any recent | all | |
| Android Studio | latest | all | Android SDK, emulator, `adb` (only for local Android builds/emulator) |
| JDK 17 | — | all | Bundled with Android Studio for Gradle builds |
| Xcode | latest | **macOS only** | iOS simulator and local iOS builds |
| CocoaPods | latest | macOS | `sudo gem install cocoapods` or `brew install cocoapods` |
| Java 11+ | — | all | **Required by the Firestore emulator** (`npm run test:rules`, `npm run emulators`) |
| Firebase CLI | 13+ | all | `npm install -g firebase-tools` |
| EAS CLI | latest | all | Use `npx eas-cli@latest …` (no global install needed) |

You do **not** need Expo Go. Spendy uses native modules (Google Sign-In, SQLCipher, etc.) that require a [development build](06-expo-development-builds.md).

## Install and check the tools

**What:** verify each tool is installed. **Where:** any directory. **OS:** all (same commands in PowerShell, cmd, bash, zsh).

```bash
node -v
npm -v
git --version
java -version
firebase --version
```

**Success looks like:** version numbers, e.g. `v22.13.0` or newer, `10.9.0`, `git version 2.4x`, `openjdk version "21…"`, `14.x.x`.

**Common errors**

| Error | Fix |
|---|---|
| `'node' is not recognized` (Windows) / `command not found` | Install Node from nodejs.org (or `nvm` / `nvm-windows`), then open a new terminal. |
| `java: command not found` | Install a JDK/JRE 11+ (e.g. Eclipse Temurin) and make sure `java` is on `PATH`. Only needed for the emulators. |
| `firebase: command not found` | `npm install -g firebase-tools`, then reopen the terminal. On macOS/Linux permission errors, use a Node version manager rather than `sudo`. |

### Install the Firebase CLI

**What:** installs the `firebase` command globally. **Where:** any directory. **OS:** all.

```bash
npm install -g firebase-tools
firebase login
```

**Success:** `firebase login` opens a browser and prints `✔ Success! Logged in as you@example.com`.
**Errors:** behind a proxy or on a headless machine use `firebase login --no-localhost`.

### Android tooling (optional, for local builds / emulator)

1. Install Android Studio. In **More Actions › SDK Manager** install the latest Android SDK Platform and **SDK Platform-Tools**.
2. Set `ANDROID_HOME`:
   - macOS/Linux (`~/.zshrc` or `~/.bashrc`): `export ANDROID_HOME=$HOME/Library/Android/sdk` (macOS) or `$HOME/Android/Sdk` (Linux) and `export PATH=$PATH:$ANDROID_HOME/platform-tools`
   - Windows: System Properties › Environment Variables › New user variable `ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`; add `%ANDROID_HOME%\platform-tools` to `Path`.
3. Check with `adb version` (success: `Android Debug Bridge version 1.0.41`).

Details: [Android device and emulator setup](07-android-setup.md).

### iOS tooling (macOS only, optional)

Install Xcode from the App Store, open it once to install components, then:

```bash
xcode-select --install
sudo xcodebuild -license accept
```

Details: [iOS device and simulator setup](08-ios-setup.md). Without a Mac you can still build iOS with EAS in the cloud ([iOS builds](25-ios-builds.md)).

Next: [Installation](03-installation.md)
