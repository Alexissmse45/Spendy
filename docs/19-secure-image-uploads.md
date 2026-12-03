# 19 — Secure image uploads and backend signatures

## Flow

```mermaid
sequenceDiagram
    participant U as User
    participant App as Spendy app
    participant DB as SQLite (device)
    participant Fn as Cloud Function getCloudinarySignature
    participant C as Cloudinary
    participant FS as Firestore
    U->>App: Take photo / choose image
    App->>App: Validate type + size (≤ 8 MB)
    App->>DB: Copy file to app storage, save transaction (receiptStatus = local)
    Note over App,DB: Transaction is saved even if offline
    App->>Fn: httpsCallable({purpose:'receipt'}) with Firebase ID token
    Fn->>Fn: Require signed-in, non-anonymous, email_verified user
    Fn-->>App: {cloudName, apiKey, timestamp, signature, folder: spendy/{uid}/receipts, uploadPreset}
    App->>C: POST multipart file + signed params
    C-->>App: {secure_url, public_id}
    App->>App: Verify URL prefix + public_id prefix
    App->>DB: receiptURL, receiptPublicId, status = uploaded; delete local copy
    App->>FS: Sync engine pushes record (rules re-check URL + public_id)
```

## Where each step lives

| Step | Code |
|---|---|
| Pick/capture, validate, copy to `documentDirectory/receipts/<scope>/` | `src/services/cloudinary/imagePicker.ts` (`pickImage`) |
| Request signature, upload, verify response | `src/services/cloudinary/cloudinary.ts` (`uploadImage`) |
| Deferred upload queue and retry | `src/contexts/DataContext.tsx` (`processUploads`, `retryUploads`) |
| Sign request (server) | `functions/src/index.ts` (`getCloudinarySignature`) + `functions/src/cloudinaryParams.ts` |
| Delete one image (server, ownership check) | `deleteCloudinaryImage` |
| Delete all user images on account deletion | `deleteAccount` (`delete_resources_by_prefix('spendy/<uid>/')`) |
| Rule-level URL validation | `firestore.rules` (`cloudinaryUrl`, `ownPublicId`) |

## What the server signs

`buildUploadParams(uid, purpose, preset, timestamp)` returns:

```json
{ "folder": "spendy/<uid>/receipts", "timestamp": 1764567890, "upload_preset": "spendy_signed" }
```

It is signed with `cloudinary.utils.api_sign_request(params, CLOUDINARY_API_SECRET)`. Changing the folder or preset on the client invalidates the signature. Cloudinary rejects signatures older than about one hour, so signatures cannot be stockpiled.

## Verification of uploaded URLs

Two independent checks:

1. **Client** (`uploadImage`): `secure_url` must start with `https://res.cloudinary.com/<cloudName>/` and `public_id` must start with the signed folder; otherwise the upload is treated as failed.
2. **Firestore Security Rules**: `receiptURL`/`attachmentURL` must match `^https://res[.]cloudinary[.]com/.*` and `receiptPublicId`/`attachmentPublicId` must match `^spendy/<uid>/.*`. Tested in `tests-rules/firestore.rules.test.ts`.

## Deferred uploads and retries

Image status values (`ImageStatus` in `src/types/models.ts`): `none`, `local`, `uploading` (reserved, not currently set), `uploaded`, `failed`.

- New/replaced images start as `local`; the file stays on the device.
- `processUploads` runs at the start of every sync cycle (signed-in users, online only). It uploads every transaction/scheduled-payment image whose status is `local` or `failed`.
- On success: `receiptURL`/`receiptPublicId` are saved, status becomes `uploaded`, and the local copy is deleted.
- On failure: status becomes `failed`, the local file is **kept**, and the transaction is untouched. Network errors stop the batch; it retries on the next sync (reconnect, app foreground, every 5 minutes, pull-to-refresh).
- **Retry button:** transaction detail and Settings › Sync & sessions › *Sync now* call `retryUploads`.
- If the user replaces the image while an upload is in flight, the stale upload result is discarded.

## Guest mode

Guest images are copied to `receipts/guest/` on the device and **never uploaded** (`processUploads` only runs when sync is enabled). They are deleted when the guest session ends.

## Profile pictures

`src/app/(app)/settings/profile.tsx` uploads avatars with `purpose: 'avatar'` (folder `spendy/<uid>/avatars`) and sets the Firebase Auth `photoURL`. This requires a connection; there is no deferred queue for avatars.

## Known limitations

- Replacing or removing a receipt deletes the old Cloudinary image **best-effort** (`deleteImage(...).catch(() => undefined)`). If the device is offline at that moment, the old image is orphaned in Cloudinary (still in the user's folder, so account deletion removes it).
- Old avatars are not deleted when replaced.
- Images attached to a scheduled payment are carried into the payment transaction only if they were already uploaded when *Mark as paid* is used.

Next: [20 — SQLite](20-sqlite.md)
