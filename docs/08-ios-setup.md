# 8. iOS device and simulator setup

Bundle identifier: **`com.alexis2026.spendy`** (override with `SPENDY_IOS_BUNDLE_ID`). Local iOS builds require **macOS + Xcode**. On Windows/Linux, use EAS cloud builds.

## Simulator (macOS)

1. Open Xcode once, then **Xcode › Settings › Platforms** and install an iOS runtime.
2. From the project root:

```bash
npm run ios
```

**Success:** the Simulator opens, the app builds and launches. Choose a specific simulator with `npx expo run:ios --device`.

Or install an EAS simulator build: `npx eas-cli@latest build --profile development-simulator --platform ios`, then drag the downloaded `.app` (from the `.tar.gz`) onto the simulator.

**Errors**

| Error | Fix |
|---|---|
| `xcrun: error: unable to find utility "simctl"` | `sudo xcode-select -s /Applications/Xcode.app` |
| Pod install fails | `cd ios && pod install --repo-update && cd ..` |
| Google sign-in crashes on launch | `GOOGLE_IOS_URL_SCHEME` missing or wrong → fix `.env` and rebuild ([Google OAuth](11-google-oauth.md)). |

## Physical iPhone

Requires an **Apple Developer Program** membership (US$99/year) for EAS internal distribution.

1. Register the device: `npx eas-cli@latest device:create`, open the link on the iPhone, install the profile.
2. Build: `npx eas-cli@latest build --profile development --platform ios`.
3. Open the install link on the iPhone.
4. iOS 16+: enable **Settings › Privacy & Security › Developer Mode** and restart when prompted.

Local alternative (macOS): connect the iPhone, `npx expo run:ios --device`, and select your team in Xcode signing if prompted (a free Apple ID works for local, 7-day builds, but Sign in with Apple requires a paid team).

## iOS-specific features

- **Face ID**: usage text is set by the `expo-local-authentication` plugin. In the simulator use **Features › Face ID › Enrolled**, then **Matching Face**.
- **Sign in with Apple**: `usesAppleSignIn: true` adds the capability; setup in [Firebase Authentication](10-firebase-authentication.md#sign-in-with-apple-ios).
- **Camera / Photos**: permission strings come from `app.config.ts`.

Next: [Firebase project](09-firebase-project.md)
