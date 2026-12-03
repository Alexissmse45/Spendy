# 11. Google OAuth setup for Android and iOS

Spendy uses `@react-native-google-signin/google-signin` v17 (configured in `src/services/auth/authService.ts`) and exchanges the returned **ID token** for a Firebase credential. Three OAuth clients are involved:

| Client type | Identifier | Used for | Goes into |
|---|---|---|---|
| **Web** (auto-created by Firebase) | — | Audience of the ID token Firebase verifies | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` |
| **Android** | package `com.alexis2026.spendy` + SHA-1 | Lets Google trust the signed Android app | nothing in `.env` (matched by package + SHA-1) |
| **iOS** | bundle ID `com.alexis2026.spendy` | iOS sign-in | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` and reversed → `GOOGLE_IOS_URL_SCHEME` |

All are managed at Google Cloud console › select your Firebase project › **APIs & Services › Credentials**.

## OAuth consent screen

APIs & Services › **OAuth consent screen** (Google Auth Platform › Branding/Audience):
1. App name `Spendy`, support email, developer contact.
2. Scopes: only `email`, `profile`, `openid` (what the app requests).
3. Audience: **External**. While in *Testing*, add your Google accounts as test users; **Publish** before release.

## Web client ID

APIs & Services › Credentials › OAuth 2.0 Client IDs › **Web client (auto created by Google Service)** › copy **Client ID** → `.env`:

```
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1234567890-abc123.apps.googleusercontent.com
```

## Get SHA-1 fingerprints

Every signing key that signs an installed build needs its SHA-1 registered.

**EAS-signed builds (development, preview, production):**

```bash
npx eas-cli@latest credentials
```
Where: project root. Choose **Android** › the profile (e.g. `development`) › **Keystore**. **Success:** lists `SHA1 Fingerprint` and `SHA256 Fingerprint`.

**Local debug builds (`npm run android`):** the generated project uses the debug keystore in `android/app/debug.keystore`. After the first `npm run android`:

```bash
# macOS / Linux
keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android
```
```powershell
# Windows PowerShell (keytool ships with Android Studio's JDK)
& "$env:ProgramFiles\Android\Android Studio\jbr\bin\keytool.exe" -list -v -keystore android\app\debug.keystore -alias androiddebugkey -storepass android -keypass android
```
**Success:** `Certificate fingerprints: SHA1: AB:CD:…`.

**Google Play release:** if you use Play App Signing, also add the **App signing key certificate** SHA-1 from Play Console › your app › **Test and release › App integrity › App signing**.

## Android client

Easiest: Firebase console › ⚙ Project settings › General › Your apps › **Android app** › **Add fingerprint** › paste each SHA-1. Firebase creates/updates the Android OAuth client.

Manual alternative: Credentials › **Create credentials › OAuth client ID › Android** › package `com.alexis2026.spendy` › SHA-1 › Create.

## iOS client

1. Credentials › **Create credentials › OAuth client ID › iOS** (or use the one created when you registered the iOS app in Firebase).
2. Bundle ID: `com.alexis2026.spendy` › Create.
3. Copy the **Client ID** and the **iOS URL scheme** (reversed client ID) into `.env`:

```
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=1234567890-ios987.apps.googleusercontent.com
GOOGLE_IOS_URL_SCHEME=com.googleusercontent.apps.1234567890-ios987
```

`GOOGLE_IOS_URL_SCHEME` is passed to the Google Sign-In config plugin in `app.config.ts` and registered as a URL type (the redirect after sign-in). **Rebuild** the iOS app after setting it.

## Testing procedure

1. Rebuild the development client after any change to `GOOGLE_IOS_URL_SCHEME`, package/bundle IDs, or after adding a new signing key.
2. Launch → **Continue with Google** → pick a test-user account.
3. Expect the dashboard. Then check Firebase › Authentication › Users.
4. Test cancel: open the picker and close it — the app stays on Welcome with no error.
5. Test offline: turn on airplane mode and tap the button — you get a network error message and can retry.

## Common errors

| Symptom | Fix |
|---|---|
| "Google sign-in is misconfigured (SHA-1 fingerprint or client ID)" / `DEVELOPER_ERROR` (code 10) on Android | SHA-1 of the installed build not registered, or wrong package. Add the fingerprint, wait a few minutes, retry. |
| "Google did not return an ID token" | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is not the Web client ID (e.g. you used the Android client ID). |
| iOS crash on tapping Google button | `GOOGLE_IOS_URL_SCHEME` missing/mismatched; rebuild. |
| `auth/invalid-credential` | Web client ID belongs to a different Google Cloud project than the Firebase project. |
| "Access blocked: app has not completed verification" | Consent screen in Testing and account not a test user → add test user or publish. |

Next: [Firestore setup](12-firestore-setup.md)
