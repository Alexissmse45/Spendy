# 31 — Troubleshooting and frequent errors

## Setup and tooling

| Symptom | Cause | Fix |
|---|---|---|
| PowerShell: `npx : File ...\npx.ps1 cannot be loaded because running scripts is disabled` | Execution policy | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or run commands from cmd / Git Bash |
| `npm ERR! ERESOLVE` when adding packages | Peer version conflicts | Install with `npx expo install <pkg>` so versions match the Expo SDK |
| `npm run doctor` reports mismatched versions | Manually installed versions | `npx expo install --fix` |
| Changes to `.env` have no effect | `EXPO_PUBLIC_*` values are inlined at bundle time | Stop Metro and run `npx expo start --dev-client --clear` |
| Strange red screens after dependency/config changes | Stale Metro cache | `npx expo start --clear` |
| App opens in **Expo Go** and crashes / "native module not found" (`RNGoogleSignin`, SQLite cipher) | Expo Go lacks these native modules | Use a development build ([06-expo-development-builds.md](06-expo-development-builds.md)) and `npm run start:dev-client` |
| `npm run test:rules`: `Could not spawn java -version` | Java not installed | Install JDK/JRE 11+ (e.g. Temurin) and reopen terminal |
| `firebase: command not found` | CLI missing | `npm install -g firebase-tools` |

## Google sign-in

| Symptom | Fix |
|---|---|
| "Google sign-in is misconfigured (SHA-1 fingerprint or client ID)" / `DEVELOPER_ERROR` / code `10` (Android) | The SHA-1 of the keystore that signed **this** build isn't in Firebase › Project settings › Android app, or the package name differs. Add debug, EAS (`npx eas-cli@latest credentials -p android`) and Play App Signing SHA-1s. |
| "Google did not return an ID token" | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` missing/wrong — it must be the **Web** client ID (type *Web application*), not the Android one |
| "Google sign-in is not configured for this build" | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` empty in this build's environment |
| iOS: sign-in sheet opens but app never receives result | `GOOGLE_IOS_URL_SCHEME` doesn't match the reversed iOS client ID; rebuild |
| "Google Play Services is missing or out of date" | Use an emulator image **with Google Play**, update Play Services |
| "This email is already linked to a different sign-in method" | Same email used with Apple and Google; use the original provider (account linking isn't implemented) |
| "Cloud sign-in isn't configured in this build" on the welcome screen | `EXPO_PUBLIC_FIREBASE_API_KEY`/`PROJECT_ID`/`APP_ID` missing |

## Firestore / Functions

| Symptom | Fix |
|---|---|
| Sync pill shows *Sync failed*, logs mention `permission-denied` | Rules not deployed (`firebase deploy --only firestore:rules`), wrong project, or user email not verified |
| `functions/not-found` | Functions not deployed or region mismatch: `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION` must be `asia-southeast1` (the region in `functions/src/index.ts`). For account deletion the app falls back to client-side deletion of Firestore data + Auth user (Cloudinary images are then **not** deleted). |
| `functions/failed-precondition` "Cloudinary is not configured" | `functions/.env` missing `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY`; redeploy |
| `functions/failed-precondition` "Please sign in again" on delete | Re-authentication older than 10 minutes; retry |
| Deploy: billing / Blaze error | Upgrade the Firebase project to Blaze |

## Emulators from devices

| Symptom | Fix |
|---|---|
| App can't reach emulators from Android emulator | `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2` |
| Physical phone can't reach emulators | Use the computer's LAN IP, same Wi-Fi, allow ports 9099/8080/5001 in the firewall; `firebase.json` already binds `0.0.0.0` |
| Accidentally using emulators in a release | Ensure `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=false` for that EAS environment |

## Cloudinary

| Symptom | Fix |
|---|---|
| Receipt stays *Saved on device* | Offline, guest mode, or sync hasn't run yet — pull to refresh on Home |
| *Upload failed · kept on device* + Cloudinary 401 `Invalid Signature` | Preset not **Signed**, wrong `CLOUDINARY_API_SECRET`, or secret updated without redeploying functions |
| 400 `Upload preset not found` | Preset name ≠ `CLOUDINARY_UPLOAD_PRESET` |
| 400 `Stale request` | Device/server clock skew > ~1 hour; fix device time (signature timestamp comes from the server, upload happens immediately after) |
| 400 `File size too large` / `Invalid image file` | Preset limits; client allows up to 8 MB of jpg/png/heic/heif/webp |
| "The upload response could not be verified" | Response URL/public_id didn't match the expected cloud/folder — check `CLOUDINARY_CLOUD_NAME` |

## Local data, security, notifications

| Symptom | Fix |
|---|---|
| Settings › Profile shows *Stored in app sandbox* instead of *Encrypted* | Binary without SQLCipher (Expo Go/web or a build made before `useSQLCipher` was enabled); rebuild the dev client |
| "Spendy couldn't open its storage on this device" | Disk full or corrupted DB; tap *Try again*. Signed-in users can sign out/in to rebuild the cache from the cloud (unsynced changes are lost) |
| Forgot PIN | Lock screen › *Forgot PIN? Sign out* (data restored from cloud after sign-in). Guests: reinstall/restart clears guest data |
| No reminders | Settings › Notifications › *Allow notifications* must be on and OS permission granted; reminders are only scheduled for future times (default 9:00 AM) |
| Android 14+: reminders arrive late | Spendy uses inexact (`bestEffort`) delivery; Android may batch alarms in Doze. Exact alarms are not requested |
| Notification permission blocked | Banner offers *Open settings*; the app keeps working without notifications |
| Camera/photos "access is off" | Enable permission for Spendy in OS Settings |

## Sync

| Symptom | Fix |
|---|---|
| *N pending* never clears while online | Open Settings › Sync & sessions › *Sync now*; check *Failed* count and the conflicts list; check rules/permissions above |
| *Sign in to sync* | Session expired — tap *Sign in* on the Home banner |
| Edits "reverted" | Another device made a newer edit; see Settings › Sync & sessions › *Updated on another device* |

Next: [32 — User guide](32-user-guide.md)
