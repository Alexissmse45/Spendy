# 10. Firebase Authentication configuration

Spendy supports **Google** (Android + iOS) and **Sign in with Apple** (iOS only, shown when available). Guest mode uses no Firebase authentication at all.

## Enable Authentication

1. Firebase console › **Build › Authentication › Get started**.
2. **Sign-in method** tab.

### Google provider

1. **Add new provider › Google** › toggle **Enable**.
2. Choose a **Project support email**.
3. **Save**.

**What you should see:** Google listed as *Enabled*. Expand **Web SDK configuration** — the **Web client ID** shown there is the value for `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.

### Sign in with Apple (iOS)

Requires the Apple Developer Program.

1. Apple Developer › **Certificates, Identifiers & Profiles › Identifiers** › select (or create) `com.alexis2026.spendy` › enable **Sign In with Apple** › Save. (EAS can also enable this capability during builds because `usesAppleSignIn: true` is set.)
2. Firebase › Authentication › Sign-in method › **Add new provider › Apple** › Enable › Save. For native iOS sign-in, the Services ID / private key fields are not required.

The app sends a SHA-256-hashed nonce to Apple and the raw nonce to Firebase (`src/services/auth/authService.ts`).

### Authorized domains

Authentication › **Settings › Authorized domains** should already contain `<project>.firebaseapp.com` and `localhost`. No changes are needed for native sign-in.

## How the app authenticates

```mermaid
flowchart TD
  A[Welcome screen] -->|Continue with Google| B[GoogleSignin.signIn]
  B --> C{cancelled?}
  C -->|yes| A
  C -->|no| D[GoogleAuthProvider.credential idToken]
  D --> E[signInWithCredential]
  E --> F{emailVerified?}
  F -->|no| G[sign out + error message]
  F -->|yes| H[ensureUserProfile users/uid]
  H --> I[Dashboard with user DB]
  A -->|Continue as Guest| J[Guest DB with demo data — no Firebase]
```

- The Google ID token is verified by Firebase; the app additionally rejects users whose `emailVerified` is false.
- Sessions persist via `initializeAuth(..., getReactNativePersistence(secureAuthStorage))` — refresh tokens are stored in the iOS Keychain / Android Keystore via `expo-secure-store`.
- If Firebase later rejects the session (`auth/user-token-expired`, revoked, disabled), sync stops with reason `auth` and the app shows "Your session expired… Sign in again" without discarding local changes.
- **Sign out** removes the account's local database, receipt files, PIN and scheduled notifications from the device (warns first if changes are unsynced).
- **Delete account** re-authenticates, then calls the `deleteAccount` function ([Cloud Functions](16-cloud-functions.md)); if the function is not deployed, it deletes the user's Firestore documents and Auth user from the client.

## Verify

1. Run the development build, tap **Continue with Google**, choose an account.
2. **What you should see:** the Home dashboard greeting with your first name.
3. Firebase console › Authentication › **Users** shows the account with provider Google.
4. Firestore › Data shows `users/{uid}` with `displayName`, `email`, `currency: PHP`, `timezone: Asia/Manila`.

If it fails, see [Google OAuth](11-google-oauth.md) and [Troubleshooting](31-troubleshooting.md).

Next: [Google OAuth setup](11-google-oauth.md)
