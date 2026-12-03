# 17 — Cloudinary account setup

Spendy stores receipt images and profile pictures on **Cloudinary**. Only the image URL and its `public_id` are saved in Firestore; image bytes never go into the database.

> **Cost:** Cloudinary has a free plan (credit-based usage limits). Check current limits at cloudinary.com/pricing before launch.
>
> **Prerequisite:** Uploads are signed by the `getCloudinarySignature` Cloud Function, so you also need Cloud Functions deployed (Firebase **Blaze** plan). See [16-cloud-functions.md](16-cloud-functions.md).

## 1. Create the account

1. Go to <https://cloudinary.com> and sign up (email, Google or GitHub).
2. Choose a **cloud name** when prompted (or accept the generated one). It appears in every image URL, e.g. `https://res.cloudinary.com/<cloud-name>/...`.

What you should see: the Cloudinary Console home page with your product environment selected.

## 2. Find the three credentials

| Value | Where in the Console | Used by | Secret? |
|---|---|---|---|
| Cloud name | Console home / **Dashboard** (top of the page), or **Settings › API Keys** | `functions/.env` → `CLOUDINARY_CLOUD_NAME` | No |
| API key | **Settings › API Keys** | `functions/.env` → `CLOUDINARY_API_KEY` | No (public identifier) |
| API secret | **Settings › API Keys** (click the eye icon to reveal) | Firebase Secret Manager → `CLOUDINARY_API_SECRET` | **Yes** |

Rules:

- The **mobile app never receives any Cloudinary configuration**. It asks the Cloud Function for a signature, and the function returns the cloud name, API key, folder and signature.
- **Never** put the API secret in `.env`, `app.config.ts`, any `EXPO_PUBLIC_*` variable, or Git.

## 3. Create the signed upload preset

Follow [18-cloudinary-upload-presets.md](18-cloudinary-upload-presets.md) to create the `spendy_signed` preset.

## 4. Configure the Cloud Functions

### 4a. Non-secret parameters — `functions/.env`

**Directory:** `spendy/functions` · **OS:** any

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

Then edit `functions/.env`:

```dotenv
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_UPLOAD_PRESET=spendy_signed
```

These are read in `functions/src/index.ts` with `defineString(...)`. `functions/.env` is git-ignored (`functions/.env.*` pattern plus `.env`).

### 4b. The secret — Firebase Secret Manager

**What it does:** stores the API secret in Google Cloud Secret Manager and grants the functions access.
**Directory:** project root (`spendy/`) · **OS:** Windows, macOS, Linux · **Requires:** Firebase CLI logged in, project selected, Blaze plan.

```bash
firebase functions:secrets:set CLOUDINARY_API_SECRET
```

You will be prompted: `? Enter a value for CLOUDINARY_API_SECRET [input is hidden]`. Paste the secret and press Enter.

Success output looks like:

```
✔  Created a new secret version projects/<id>/secrets/CLOUDINARY_API_SECRET/versions/1
```

Common errors:

| Error | Fix |
|---|---|
| `Secret Manager API has not been used in project ...` | Answer **Yes** when the CLI offers to enable it, or enable it in Google Cloud Console › APIs & Services. |
| `Your project must be on the Blaze plan` | Upgrade in Firebase Console › Usage and billing. |
| `No currently active project` | Run `firebase use --add` in the project root. |

For the **local emulator only**, put the secret in `functions/.secret.local` (git-ignored):

```dotenv
CLOUDINARY_API_SECRET=your-api-secret
```

### 4c. Deploy

```bash
npm --prefix functions install
firebase deploy --only functions
```

**Directory:** project root · **OS:** any. Success ends with `✔ Deploy complete!` and lists `getCloudinarySignature`, `deleteCloudinaryImage` and `deleteAccount` in region `asia-southeast1`.

## 5. Verify

1. Sign in to the app with Google on a development build.
2. Add an expense, attach a receipt, save.
3. With internet on, wait a few seconds (or pull to refresh on Home).
4. Open the transaction. What you should see: **Receipt — Uploaded to cloud**.
5. In the Cloudinary Console › **Media Library**, open the folder `spendy/<your-firebase-uid>/receipts`. What you should see: the image.
6. In Firebase Console › Firestore › `users/<uid>/transactions/<id>`: `receiptURL` starts with `https://res.cloudinary.com/<cloud-name>/` and `receiptPublicId` starts with `spendy/<uid>/`.

If the status shows **Upload failed · kept on device**, see [31-troubleshooting.md](31-troubleshooting.md#cloudinary).

Next: [18 — Upload presets](18-cloudinary-upload-presets.md)
