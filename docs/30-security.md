# 30 — Security recommendations

## Implemented controls

### Identity and sessions
- Google sign-in via the native Google SDK → Firebase `signInWithCredential`; Firebase verifies the Google ID token server-side. Users without a verified email are signed out immediately (`authService.finishSignIn`).
- Sign in with Apple uses a SHA-256-hashed nonce.
- Firebase session tokens are persisted through a **SecureStore-backed adapter** (`src/services/firebase/secureAuthStorage.ts`, Keychain/Keystore, `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, chunked), not plain AsyncStorage.
- Expired/revoked sessions stop sync and prompt re-authentication; local data is kept.
- Destructive actions (account deletion) re-authenticate first; the `deleteAccount` function also rejects sign-ins older than 10 minutes.

### Data access
- Firestore Security Rules (`firestore.rules`): owner-only access under `users/{uid}`, anonymous/unauthenticated denied, verified email required for writes, strict per-collection schemas (`hasOnly` keys, types, sizes), `syncVersion` must increase by exactly 1, `serverUpdatedAt` must equal server time, Cloudinary URL and own-folder `public_id` checks, everything else denied. Covered by 22 emulator tests.
- Guests never authenticate with Firebase and cannot reach cloud data.
- Financial settings (salary, balances) live in a private subcollection, never in the `users/{uid}` profile document (rules forbid extra profile fields).

### On-device storage
- SQLite encrypted with **SQLCipher**; random 32-byte key per database in SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
- Separate databases for each account and for guest; sign-out wipes the account's DB, key, local receipt files, PIN and scheduled notifications.
- Optional **PIN**: salted SHA-256 hash in SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), **5 failed attempts → 30-second lockout**; weak PINs (all-same, sequential) rejected. Optional biometrics (`expo-local-authentication`). App re-locks after 60 s in background. Financial Overview can require a second unlock.
- *Hide balances* privacy toggle masks amounts app-wide.

### Images
- Cloudinary API secret only in Secret Manager; uploads are signed server-side and restricted to `spendy/<uid>/…`; client and rules verify returned URLs; deletion function checks ownership. See [19-secure-image-uploads.md](19-secure-image-uploads.md).

### Privacy hygiene
- Notifications hide amounts by default and never include salary.
- The logger (`src/utils/logger.ts`) logs only scope, message and error name/code/message — never records or amounts. Raw Firebase errors are mapped to friendly messages (`src/utils/errors.ts`).
- CSV export escapes cells starting with `=`, `+`, `-`, `@`, tab or CR (formula injection) and is shared only through the OS share sheet. PDF HTML is escaped.
- No analytics or advertising SDKs; no data sent to AI providers.

## Recommendations

1. **Enable Firebase App Check** and enforce it on Firestore and Functions (not implemented).
2. **Restrict API keys** in Google Cloud Console (Android package + SHA-1, iOS bundle ID).
3. **Separate dev and prod projects**; never point dev builds at prod data.
4. **Rotate** the Cloudinary API secret if it may have leaked: Cloudinary › API Keys › generate new, then `firebase functions:secrets:set CLOUDINARY_API_SECRET` and redeploy functions.
5. Add **rate limiting** / quotas on callable functions.
6. Implement **Apple token revocation** on account deletion for Sign in with Apple users.
7. Keep dependencies current: `npx expo install --fix`, `npm audit` (review before `--force`).
8. Review the **privacy policy and terms** templates with a professional.
9. Consider certificate pinning only if your threat model requires it (adds operational risk).
10. Never commit `.env`, `functions/.env`, `functions/.secret.local`, keystores, `.p8/.p12` files or service-account JSON (already in `.gitignore`).

## Reporting

Document a security contact for the published app (e.g. in the store listing) so users can report issues.

Next: [31 — Troubleshooting](31-troubleshooting.md)
