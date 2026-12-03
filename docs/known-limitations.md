# Known limitations and remaining work

This page states plainly what is **not** done or **not verified** in this version of Spendy (1.0.0 MVP).

## Not yet verified (needs your accounts or devices)

| Item | Status |
|---|---|
| Running on a physical Android or iOS device, an emulator or a simulator | Not run during development. The JS bundles for both platforms compile (`expo export`), but no native build was produced. |
| Real Google sign-in and Sign in with Apple | Code is implemented. It needs your OAuth clients and SHA-1/bundle IDs. |
| Real Cloudinary uploads | Code and Cloud Function are implemented, and the signing parameters are unit-tested. No upload to a real account was made. |
| Deploying rules and functions to a real Firebase project | Rules are tested in the emulator (22 tests) and functions compile. Not deployed. |
| EAS builds, TestFlight, Play Console, App Store | Documented, not executed. |
| Manual QA checklist ([Testing](22-testing.md)) | Not executed. |

## Functional limitations

- **Single currency for totals.** You can change the default currency, but totals and charts add amounts without converting. Each record keeps the currency it was saved with.
- **Timezone.** Dates use the device's local calendar. The `timezone` field on the profile (default `Asia/Manila`) is stored but doesn't change any calculations.
- **In-memory lists.** The data provider loads all records for the signed-in user into memory. That's fine for thousands of transactions, but very large histories (tens of thousands) would need paging.
- **Conflict resolution is last-writer-wins by client timestamp.** The losing version is kept in the Sync screen for review but isn't merged automatically. Big clock differences between devices can pick the "wrong" newer edit, although an older edit can never silently replace a newer server version.
- **Recurring series.** Editing one occurrence doesn't change future ones. Each occurrence is created when the previous one is marked as paid. There's no bulk "edit series" or "delete series".
- **Image cleanup.** Replaced or removed receipts are deleted from Cloudinary on a best-effort basis. Deletes that fail while offline aren't retried, so images can be orphaned (they're still deleted when the account is deleted).
- **Profile photo changes need internet.** These aren't queued offline, and a replaced profile photo isn't deleted from Cloudinary.
- **Account deletion fallback.** If the `deleteAccount` Cloud Function isn't deployed, the app deletes Firestore data and the login from the client, but **not** Cloudinary images. Deploy the function for complete deletion.
- **Attachments on scheduled payments** carry over to the payment transaction only if they had already uploaded when you tapped *Mark as paid*.
- **No rate limiting or App Check on the Cloudinary signing function.** Any signed-in user can request upload signatures for their own folder. Add App Check and quotas before a public launch.
- **Same email on Google and Apple** isn't linked automatically. Signing in with the second provider shows an "already linked to a different sign-in method" error.
- **Guest → account import** isn't offered. Guest data is never merged into an account, by design.
- **Logout removes local data.** If changes haven't synced yet, the app warns you, but you can still choose to sign out and lose them.
- **Notifications** use inexact scheduling (`bestEffort`). On Android 14+ they can arrive a few minutes late. Push (remote) notifications aren't implemented; only local notifications are.
- **Weekly summary** is a generic reminder without figures, on purpose, for privacy.
- **PDF export** uses the system print engine (`expo-print`). Layout can differ slightly between Android and iOS.
- **AI assistant** isn't implemented. The data layer (pure calculation functions, typed records) is ready for it, and no financial data is sent to any AI provider.
- **Firebase App Check** isn't enabled yet. It's recommended before production (see [Production configuration](29-production-config.md)).
- **Web** isn't a supported target (the native modules have no web implementation).

## Assets

- The app icon, splash and logo were **cropped and upscaled from a low-resolution screenshot** (about 112 px). Replace them with the original 1024×1024 artwork before store submission. Files: `assets/icon.png`, `assets/splash-icon.png`, `assets/android-icon-foreground.png`, `assets/android-icon-background.png`, `assets/branding/spendy-logo-512.png`.
- The monochrome Android icon (`assets/android-icon-monochrome.png`) is a simple placeholder silhouette.
- The privacy policy and terms (`src/app/(app)/settings/legal.tsx`) are templates that describe the app's actual behaviour. Have them reviewed, and host a public copy, because both stores require a privacy policy URL.

Next: [Troubleshooting](31-troubleshooting.md)
