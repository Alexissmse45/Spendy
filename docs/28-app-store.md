# 28 — Apple App Store publishing

> **Fee:** Apple Developer Program **US$99/year**. Start from a build already processed in TestFlight ([26-testflight.md](26-testflight.md)).

## Requirements Spendy already meets

| Guideline | How Spendy meets it |
|---|---|
| 4.8 Login services — apps offering Google sign-in must offer an equivalent privacy-focused option | **Sign in with Apple** is shown on iOS (`src/app/(auth)/welcome.tsx`, `expo-apple-authentication`) |
| 5.1.1(v) Account deletion | Settings › **Delete account** removes Auth user, Firestore data and Cloudinary images (`deleteAccount` function) |
| Use without account where possible | **Continue as Guest** |
| Purpose strings | Camera, Photo Library and Face ID descriptions in `app.config.ts` |

Note: for Sign in with Apple, enable the **Apple** provider in Firebase Authentication (Service ID / key setup) — see [10-firebase-authentication.md](10-firebase-authentication.md). Token revocation on Apple account deletion is **not implemented** (Apple asks apps using SIWA to revoke tokens on deletion via the REST API) — see [known-limitations.md](known-limitations.md).

## 1. App information

App Store Connect › your app:

1. **App Information:** category *Finance*, content rights, age rating questionnaire (no objectionable content → 4+; you may choose 17+ for a finance app if preferred).
2. **Pricing and Availability:** Free; select countries.
3. **Privacy Policy URL:** a public, reviewed policy (the in-app `legal.tsx` text is a template).

## 2. App Privacy ("nutrition labels")

Answers matching current behaviour:

| Data type | Collected | Linked to user | Tracking | Purpose |
|---|---|---|---|---|
| Name | Yes | Yes | No | App Functionality |
| Email Address | Yes | Yes | No | App Functionality |
| Photos (receipts/avatar) | Yes (optional) | Yes | No | App Functionality |
| Other Financial Info | Yes | Yes | No | App Functionality |
| Usage data, diagnostics, identifiers, location | **Not collected** | — | — | — |

## 3. Version page

1. **Screenshots:** 6.7"/6.9" and 6.5" iPhone sets (take them from a TestFlight build; none are included in this repo).
2. Description, keywords, support URL, marketing URL (optional).
3. **Build:** select the processed build.
4. **App Review Information:** contact info; in *Notes*, explain that **Continue as Guest** demonstrates all features without an account and that Google/Apple sign-in enables cloud sync. Provide a test Google account if you want reviewers to test sync.
5. **Submit for Review.**

## 4. After approval

Choose manual or automatic release. Future updates: bump `version` in `app.config.ts` for user-visible versions; build numbers auto-increment on EAS.

Next: [29 — Production configuration](29-production-config.md)
