# 4. Local environment configuration

Spendy reads configuration from environment variables. **Nothing secret is ever placed in the app.** Any variable starting with `EXPO_PUBLIC_` is inlined into the JavaScript bundle and is public.

## Create your `.env`

**What:** copies the template. **Where:** project root. 

```bash
# macOS / Linux / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bat
:: Windows cmd
copy .env.example .env
```

**Success:** a `.env` file exists next to `package.json`. It is listed in `.gitignore` — never commit it.

Expo CLI loads `.env` automatically for `npx expo start`, `npm run android`, `npm run ios` and `npx expo export`. After editing it, restart Metro with `npx expo start --clear`.

## Variable reference

### Client (bundled into the app, public)

| Variable | Where it comes from | Used in |
|---|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Firebase console › ⚙ Project settings › General › Your apps › **Web app** › SDK setup and configuration › Config › `apiKey` | `src/constants/config.ts` |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | same config › `authDomain` | 〃 |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | same config › `projectId` | 〃 |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | same config › `storageBucket` (not used for uploads; kept for a complete config) | 〃 |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | same config › `messagingSenderId` | 〃 |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | same config › `appId` | 〃 |
| `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION` | Must equal the region in `functions/src/index.ts` (`asia-southeast1`) | `src/services/firebase/app.ts` |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google Cloud console › APIs & Services › Credentials › OAuth 2.0 Client IDs › **Web client (auto created by Google Service)** | Google Sign-In `webClientId` |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | same page › your **iOS** client | Google Sign-In `iosClientId` |
| `EXPO_PUBLIC_USE_FIREBASE_EMULATORS` | `true` to point the app at local emulators | `src/services/firebase/app.ts` |
| `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST` | LAN IP of the computer running emulators (`10.0.2.2` from the Android emulator) | 〃 |

If the Firebase values are missing, the app still runs: the welcome screen shows "Cloud sign-in isn't configured" and only **Continue as Guest** works (`isFirebaseConfigured()` in `src/constants/config.ts`).

### Build time (read by `app.config.ts`, not secret)

| Variable | Meaning | Default |
|---|---|---|
| `GOOGLE_IOS_URL_SCHEME` | Reversed iOS client ID, e.g. `com.googleusercontent.apps.1234-abcd`. Passed to the Google Sign-In config plugin | placeholder value |
| `SPENDY_IOS_BUNDLE_ID` | iOS bundle identifier | `com.alexis2026.spendy` |
| `SPENDY_ANDROID_PACKAGE` | Android application ID | `com.alexis2026.spendy` |
| `EAS_PROJECT_ID` | expo.dev › your project › Project ID (written for you by `npx eas-cli@latest init`) | none |
| `EXPO_OWNER` | Expo account/organisation that owns the project | none |

Changing any of these changes native configuration: rebuild the development build afterwards.

### Backend (Cloud Functions — never in the app)

| Variable | Where it goes | Source |
|---|---|---|
| `CLOUDINARY_CLOUD_NAME` | `functions/.env` | Cloudinary console › Dashboard / API Keys |
| `CLOUDINARY_API_KEY` | `functions/.env` | same |
| `CLOUDINARY_UPLOAD_PRESET` | `functions/.env` (default `spendy_signed`) | Cloudinary › Settings › Upload › Upload presets |
| `CLOUDINARY_API_SECRET` | **Secret Manager**: `firebase functions:secrets:set CLOUDINARY_API_SECRET`; for the emulator only: `functions/.secret.local` | Cloudinary API Keys |

Create `functions/.env` from the template (in `spendy/functions/`):

```bash
cp .env.example .env          # macOS / Linux
```
```powershell
Copy-Item .env.example .env   # Windows PowerShell
```

See [Cloud Functions](16-cloud-functions.md) and [Cloudinary setup](17-cloudinary-setup.md).

### Deployment environment (EAS)

For EAS cloud builds, `.env` on your machine is uploaded only if it is not git-ignored, which it is. Define the same `EXPO_PUBLIC_*` and build-time variables as **EAS environment variables** for the `development`, `preview` and `production` environments (these names match `eas.json`):

```bash
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_FIREBASE_API_KEY --value "<value>" --visibility plaintext
```

Repeat per variable (or use expo.dev › project › **Environment variables**). Details in [Production configuration](29-production-config.md).

## Common errors

| Symptom | Cause / fix |
|---|---|
| Welcome screen says cloud sign-in isn't configured | `.env` missing or Metro started before it was created → fix `.env`, run `npx expo start --clear`. |
| "Google sign-in is not configured for this build" | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` empty. |
| Uploads fail with "not available right now" | Region mismatch between `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION` and the deployed functions, or functions not deployed. |

Next: [Running locally](05-running-locally.md)
