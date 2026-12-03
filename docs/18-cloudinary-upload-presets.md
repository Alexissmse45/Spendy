# 18 — Cloudinary upload preset (`spendy_signed`)

The Cloud Function signs every upload with an **upload preset**. The preset must be **Signed**; an unsigned preset would let anyone with your cloud name upload files.

## Create the preset

1. Cloudinary Console › **Settings** (gear icon) › **Upload** › **Upload presets**.
2. Click **Add upload preset**.
3. **Upload preset name:** `spendy_signed` (must equal `CLOUDINARY_UPLOAD_PRESET` in `functions/.env`; that is also the default in `functions/src/index.ts`).
4. **Signing mode:** **Signed**.
5. **Folder:** leave empty. The folder is chosen by the server and is part of the signature: `spendy/{uid}/receipts` or `spendy/{uid}/avatars` (see `functions/src/cloudinaryParams.ts`).
6. Recommended restrictions (in the preset's *Upload control* / *Media analysis & AI* sections — names vary slightly between Console versions):
   - **Allowed formats:** `jpg,png,webp,heic`
   - **Max file size:** 8 MB (`8388608` bytes) — matches the client check in `src/constants/config.ts` (`IMAGE_LIMITS.maxBytes`).
   - **Use filename / unique filename:** off / on (Cloudinary generates a unique `public_id`).
   - **Overwrite:** off.
   - Optional **incoming transformation** to limit size, e.g. `c_limit,w_2000,h_2000,q_auto`.
7. Click **Save**.

What you should see: `spendy_signed` listed with mode **Signed**.

## Why the restrictions matter

The client already validates type (`image/jpeg`, `image/png`, `image/heic`, `image/heif`, `image/webp`) and size before uploading (`src/services/cloudinary/imagePicker.ts`). The preset enforces the same limits **server-side at Cloudinary**, so a modified client cannot upload arbitrary files even with a valid signature.

Note: the client allows `image/heif`; add `heif` to *Allowed formats* if you want HEIF uploads to succeed.

## Verify

After deploying functions, attach a receipt in the app while online. A failed upload with HTTP 400 `Upload preset not found` means the preset name doesn't match `CLOUDINARY_UPLOAD_PRESET`. HTTP 401 `Invalid Signature` usually means the preset is not *Signed* or the API secret is wrong — see [31-troubleshooting.md](31-troubleshooting.md#cloudinary).

Next: [19 — Secure image uploads](19-secure-image-uploads.md)
