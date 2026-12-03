# 29 — Production environment configuration

## 1. Separate Firebase projects

Use at least two Firebase projects, e.g. `spendy-dev` and `spendy-prod`. Each needs its own Web app config, Android/iOS apps (with the correct SHA-1s and bundle ID), OAuth clients, rules and functions.

**Directory:** project root · **OS:** any

```bash
firebase use --add
```

Pick the project, give it an alias (`dev`, `prod`). This writes `.firebaserc` (see `.firebaserc.example`). Switch with `firebase use prod`.

## 2. Deploy backend to production

```bash
firebase use prod
firebase deploy --only firestore:rules,firestore:indexes
firebase functions:secrets:set CLOUDINARY_API_SECRET
firebase deploy --only functions
```

- Functions require the **Blaze** (pay-as-you-go) plan. Set a budget alert in Google Cloud Billing.
- `functions/.env` holds the Cloudinary cloud name/key/preset. For different values per project, use `functions/.env.<projectId>` or `.env.<alias>` (Firebase loads project-specific env files; they are git-ignored by `functions/.env.*`).
- Region is fixed to `asia-southeast1` in `functions/src/index.ts`; `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION` in the app must match.

Success: `✔ Deploy complete!`. Errors: `HTTP Error: 403, ... billing` → upgrade to Blaze; `Error: Failed to load function definition` → run `npm --prefix functions run build` and fix TypeScript errors.

## 3. EAS environment variables

`.env` never reaches EAS cloud builds. Each `eas.json` profile declares an `environment` (`development`, `preview`, `production`). Create variables per environment:

```bash
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_FIREBASE_API_KEY --value "AIza..." --visibility plaintext
```

or in expo.dev › your project › **Environment variables**.

| Variable | Where used | Visibility |
|---|---|---|
| `EXPO_PUBLIC_FIREBASE_*` (6 values) | App bundle | plaintext (public by nature) |
| `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION` | App bundle | plaintext |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | App bundle | plaintext |
| `EXPO_PUBLIC_USE_FIREBASE_EMULATORS` | App bundle | must be `false` in production |
| `GOOGLE_IOS_URL_SCHEME`, `SPENDY_IOS_BUNDLE_ID`, `SPENDY_ANDROID_PACKAGE`, `EAS_PROJECT_ID`, `EXPO_OWNER` | `app.config.ts` at build time | plaintext |
| Cloudinary values | **Not** in EAS — backend only | — |

List them with `npx eas-cli@latest env:list --environment production`. For local runs against a given environment: `npx eas-cli@latest env:pull --environment development` writes a `.env.local` (git-ignored).

## 4. Checklist before release

- [ ] `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=false` for production.
- [ ] Production Firebase rules deployed and `npm run test:rules` green.
- [ ] Functions deployed; `CLOUDINARY_API_SECRET` set in the **production** project.
- [ ] Cloudinary `spendy_signed` preset is **Signed** with format/size limits.
- [ ] Release SHA-1 (EAS keystore) and **Play App Signing** SHA-1 added to the production Android app.
- [ ] iOS OAuth client + `GOOGLE_IOS_URL_SCHEME` for the production bundle ID.
- [ ] Apple sign-in provider configured in Firebase Auth.
- [ ] Hosted privacy policy URL.
- [ ] Google Cloud API key restrictions (Credentials › API key › restrict to Android apps/iOS apps and the Firebase APIs used).
- [ ] Budget alerts in Google Cloud Billing and Cloudinary usage alerts.

## 5. Recommended (not implemented)

- **Firebase App Check** (Play Integrity / App Attest) to make it harder for non-app clients to call Firestore and the signing function. Not wired into the app; adding it requires `@react-native-firebase/app-check` or a custom provider and enforcing it on Functions (`enforceAppCheck: true`).
- Rate limiting on `getCloudinarySignature` (currently relies on Cloudinary preset limits and authentication).
- Crash reporting (e.g. Sentry) — avoid logging financial values.

Next: [30 — Security](30-security.md)
