# 16. Cloud Functions configuration and deployment

Source: `functions/src/index.ts` (2nd-gen callable functions, Node 22 runtime, region **asia-southeast1** via `setGlobalOptions`). **Requires the Blaze plan.**

| Function | Called from | What it does |
|---|---|---|
| `getCloudinarySignature` | `src/services/cloudinary/cloudinary.ts` | Requires a signed-in, non-anonymous, email-verified caller. Signs `{folder: spendy/{uid}/receipts|avatars, timestamp, upload_preset}` with the Cloudinary API secret and returns `{cloudName, apiKey, timestamp, signature, folder, uploadPreset}`. |
| `deleteCloudinaryImage` | when a receipt is replaced/removed | Deletes an image only if its public ID starts with `spendy/{uid}/`. |
| `deleteAccount` | Settings › Delete account | Requires sign-in within the last 10 minutes; recursively deletes `users/{uid}`, deletes Cloudinary resources under `spendy/{uid}/`, deletes the Auth user. |

The app's region is `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION` (default `asia-southeast1`). If you change the region in `functions/src/index.ts`, change the env var too.

## Configuration

Parameters (non-secret) in `functions/.env` — copy from `functions/.env.example`:

```
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=000000000000000
CLOUDINARY_UPLOAD_PRESET=spendy_signed
```

Secret in Google Secret Manager:

```bash
firebase functions:secrets:set CLOUDINARY_API_SECRET
```

**Where:** project root. **OS:** all. Paste the secret when prompted (input is hidden). **Success:** `✔ Created a new secret version projects/…/secrets/CLOUDINARY_API_SECRET/versions/1`. **Error:** `requires the Blaze plan` → upgrade ([Firebase project](09-firebase-project.md)).

For the **emulator only**, put the secret in `functions/.secret.local` (git-ignored):

```
CLOUDINARY_API_SECRET=your-api-secret
```

## Build and test

**Where:** project root. **OS:** all.

```bash
npm run test:functions
```

Runs `tsc` in `functions/` and the Node test runner on `lib/cloudinaryParams.test.js` (folder scoping, uid validation, ownership checks).

**Success:** `ℹ tests 3` / `ℹ pass 3` / `ℹ fail 0` (verified in the development session).

Equivalent inside `functions/`: `npm run build` then `npm test`. `npm run build:watch` recompiles on change.

## Deploy

**Where:** project root (`firebase.json` runs `npm --prefix functions run build` as predeploy). **OS:** all.

```bash
firebase deploy --only functions
```

(or `npm run deploy` inside `functions/`.)

**Success:**
```
✔  functions[getCloudinarySignature(asia-southeast1)] Successful create operation.
✔  functions[deleteCloudinaryImage(asia-southeast1)] Successful create operation.
✔  functions[deleteAccount(asia-southeast1)] Successful create operation.
✔  Deploy complete!
```

On first deploy the CLI may ask to enable APIs (Cloud Functions, Cloud Build, Artifact Registry, Secret Manager, Eventarc) — answer yes.

**Common errors**

| Error | Fix |
|---|---|
| `Your project must be on the Blaze plan` | Upgrade billing. |
| `Missing required parameter CLOUDINARY_CLOUD_NAME` | Create `functions/.env` or answer the prompt during deploy. |
| `Secret CLOUDINARY_API_SECRET not found` | Run `firebase functions:secrets:set CLOUDINARY_API_SECRET`. |
| Predeploy `tsc` errors | Run `npm --prefix functions run build` and fix the reported file. |
| Build fails on Node version | `functions/package.json` requires `"node": "22"` runtime; this is the deployed runtime, your local Node can be newer. |

## Logs

```bash
cd functions
npm run logs
```

Shows `firebase functions:log`. The functions log no personal or financial data.

## Verify

1. Sign in on the app, add an expense with a receipt photo while online.
2. The transaction detail shows "Uploaded to cloud"; Firestore `receiptURL` begins with `https://res.cloudinary.com/<cloud>/` and `receiptPublicId` with `spendy/<uid>/receipts/`.
3. Cloudinary › Media Library › folder `spendy/<uid>/receipts` contains the image.

Not verified in the development session: deployment to a real project and real Cloudinary uploads.

Next: [Cloudinary setup](17-cloudinary-setup.md)
