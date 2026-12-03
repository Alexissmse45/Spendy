# 9. Firebase project creation

## Create the project

1. Open https://console.firebase.google.com and click **Create a project** (or **Add project**).
2. Enter a name, e.g. `spendy-prod`. Note the generated **Project ID** (e.g. `spendy-prod-1a2b3`).
3. Google Analytics: optional — Spendy does not use it. You can disable it.
4. Click **Create project**.

**What you should see:** the project overview page.

Recommended: create two projects, `spendy-dev` and `spendy-prod`, and use separate `.env` / EAS environments for each.

## Upgrade to Blaze (needed for Cloud Functions)

Cloud Functions and Secret Manager (used for the Cloudinary secret) require the **Blaze pay-as-you-go plan**.

1. Bottom-left **Spark** badge › **Upgrade** › **Blaze**.
2. Link or create a Cloud Billing account.
3. Recommended: set a budget alert in Google Cloud console › **Billing › Budgets & alerts**.

Without Blaze, sign-in and sync still work; receipt/avatar uploads and server-side account deletion do not (the app falls back to client-side deletion of Firestore data).

## Register a Web app (to get the JS SDK config)

Spendy uses the Firebase **JavaScript** SDK, so it needs the **Web** app config (not `google-services.json` / `GoogleService-Info.plist`).

1. Project overview › **</> (Web)** › nickname `spendy-app` › do not enable Hosting › **Register app**.
2. Copy the `firebaseConfig` values into `.env`:

```
EXPO_PUBLIC_FIREBASE_API_KEY=…            # apiKey
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=…        # authDomain
EXPO_PUBLIC_FIREBASE_PROJECT_ID=…         # projectId
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=…     # storageBucket
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=…
EXPO_PUBLIC_FIREBASE_APP_ID=…             # appId
```

You can find these again at **⚙ Project settings › General › Your apps › (Web app) › SDK setup and configuration › Config**.

## Register Android and iOS apps (for Google OAuth clients)

Registering the native apps makes Firebase create the matching OAuth clients.

**Android:** Project overview › **Add app › Android**
- Package name: `com.alexis2026.spendy`
- Debug signing certificate SHA-1: see [Google OAuth](11-google-oauth.md#get-sha-1-fingerprints)
- Download of `google-services.json` is **not required** (and is git-ignored).

**iOS:** **Add app › iOS**
- Bundle ID: `com.alexis2026.spendy`
- `GoogleService-Info.plist` is not required.

## Connect the CLI to the project

**What:** tells the Firebase CLI which project to deploy to. **Where:** project root. **OS:** all.

```bash
firebase use --add
```

Pick your project and an alias (e.g. `default`). This writes `.firebaserc` (a template is provided as `.firebaserc.example`).

**Success:** `Now using alias default (spendy-prod-1a2b3)`.
**Errors:** `Failed to authenticate` → `firebase login`.

## Checklist

- [ ] Project created, Blaze enabled (if using functions)
- [ ] Web app config copied into `.env`
- [ ] Android + iOS apps registered
- [ ] `firebase use --add` done

Next: [Firebase Authentication](10-firebase-authentication.md)
