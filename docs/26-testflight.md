# 26 — TestFlight distribution

> Requires Apple Developer Program (US$99/year) and an app record in App Store Connect.

## 1. Create the app record

1. <https://appstoreconnect.apple.com> › **Apps** › **+** › **New App**.
2. Platform iOS, name **Spendy** (must be unique on the store — add a suffix if taken), primary language, bundle ID = `SPENDY_IOS_BUNDLE_ID`, SKU e.g. `spendy-ios`.

What you should see: the app's page with an empty *TestFlight* tab.

## 2. Build and submit

**Directory:** project root · **OS:** any

```bash
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --latest
```

Or in one step: `npx eas-cli@latest build -p ios --profile production --auto-submit`.

`submit` asks for your Apple ID and creates/uses an **App Store Connect API key** (recommended; EAS can generate it). `eas.json` › `submit.production.ios` is empty, so EAS prompts for the App Store Connect app ID on first run (you can add `ascAppId` there later).

Success: `✔ Submitted your app to Apple App Store Connect!`. Processing takes 5–30 minutes; you get an email when the build is ready.

## 3. Test

1. App Store Connect › your app › **TestFlight**.
2. Answer the **export compliance** question if prompted (the app declares `ITSAppUsesNonExemptEncryption: false`).
3. **Internal testing:** add up to 100 team members — available immediately.
4. **External testing:** create a group, add testers by email or public link; the first build needs a brief Beta App Review. Provide a test note explaining "Continue as Guest" works without an account.
5. Testers install the **TestFlight** app and accept the invite.

## Common errors

| Error | Fix |
|---|---|
| `Missing Compliance` on the build | Answer the encryption question in TestFlight |
| `Invalid Bundle. ... NSCameraUsageDescription` | Already set in `app.config.ts` › `ios.infoPlist`; ensure you're on the latest build |
| `The bundle version must be higher` | Let EAS auto-increment, or `npx eas-cli@latest build:version:set -p ios` |

Next: [27 — Google Play publishing](27-google-play.md)
