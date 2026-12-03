# 25 — iOS build generation

> **Requires an Apple Developer Program membership (US$99/year)** for device and App Store builds. iOS **Simulator** builds don't need it. EAS builds in the cloud, so you do **not** need a Mac for cloud builds; you need one only for `npm run ios` / local builds.

## Identifiers

- Bundle ID: `SPENDY_IOS_BUNDLE_ID`, default `com.alexis2026.spendy` (`app.config.ts`). Change it before your first build if you don't own that namespace; it must match the iOS app in Firebase and the Google iOS OAuth client.
- `GOOGLE_IOS_URL_SCHEME` (reversed iOS client ID) is injected by the Google Sign-In config plugin. A placeholder scheme means Google sign-in will fail on iOS.
- `usesAppleSignIn: true` adds the Sign in with Apple capability.
- `ITSAppUsesNonExemptEncryption: false` is set (standard HTTPS/SQLCipher use typically qualifies for exemption — confirm for your situation).

## Simulator build (free)

**Directory:** project root · **OS:** any

```bash
npx eas-cli@latest build --platform ios --profile development-simulator
```

Success: a `.tar.gz` containing `Spendy.app`; on a Mac, drag it onto a running Simulator. Then `npm run start:dev-client`.

## Device development build

```bash
npx eas-cli@latest device:create
npx eas-cli@latest build --platform ios --profile development
```

`device:create` gives a URL/QR to register a device UDID. The build step asks to log in to your Apple account and creates certificates/provisioning profiles automatically. Success: install link/QR for registered devices.

## Production build (App Store / TestFlight)

```bash
npx eas-cli@latest build --platform ios --profile production
```

Success: an `.ipa` stored on EAS; build number auto-incremented (`autoIncrement`, remote version source).

Credentials can be reviewed with `npx eas-cli@latest credentials -p ios`.

## Local build (macOS only)

```bash
npm run ios
```

Runs `expo run:ios` — requires Xcode and CocoaPods; generates `ios/` (git-ignored).

## Common errors

| Error | Fix |
|---|---|
| `You have no team associated with your Apple account` | Enrol in the Apple Developer Program |
| `Bundle identifier is not available` | Choose a unique `SPENDY_IOS_BUNDLE_ID` |
| Google sign-in returns to app with error / doesn't return | `GOOGLE_IOS_URL_SCHEME` wrong or not set for that EAS environment; rebuild after fixing |
| `Provisioning profile doesn't include the Sign in with Apple capability` | Re-run the build and let EAS regenerate the profile, or enable the capability for the App ID in the Apple Developer portal |

Next: [26 — TestFlight](26-testflight.md)
