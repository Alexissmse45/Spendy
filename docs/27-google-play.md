# 27 — Google Play Store publishing

> **Fee:** Google Play Console developer registration is a **one-time US$25**. New personal accounts must run a **closed test with at least 12 testers for 14 days** before production access (current Google policy — verify in Play Console).

## 1. Create the app

1. <https://play.google.com/console> › **Create app**.
2. App name *Spendy*, default language, **App**, **Free**, accept declarations.

## 2. First upload (manual)

Google requires the first AAB to be uploaded manually before API submissions work.

1. Build: `npx eas-cli@latest build -p android --profile production` (see [24-android-builds.md](24-android-builds.md)).
2. Download the `.aab`.
3. Play Console › **Test and release › Testing › Internal testing** › **Create new release** › upload the AAB.
4. Accept **Play App Signing**.
5. Copy the **App signing key SHA-1** (Test and release › App integrity) into Firebase › Project settings › Android app › *Add fingerprint*. Without it Google sign-in fails for Play-installed builds.

## 3. Later releases with EAS Submit

Create a Google Cloud **service account** with Play Console access (Play Console › Users and permissions › Invite the service account e-mail, grant *Release* permissions) and download its JSON key. Do not commit it.

**Directory:** project root · **OS:** any

```bash
npx eas-cli@latest submit --platform android --latest
```

EAS asks for the service-account JSON path the first time (it can store it). `eas.json` › `submit.production.android.track` is **`internal`**, so releases go to Internal testing; promote them in Play Console.

Success: `✔ Submitted your app to Google Play Store!`

Errors: `The caller does not have permission` → service account not invited/granted; `Package not found` → do the first manual upload; `Version code already used` → rebuild (EAS auto-increments).

## 4. Store listing and policy forms

Complete **Grow users › Store presence › Main store listing** (short/full description, icon 512×512, feature graphic 1024×500, phone screenshots — take real screenshots from a test build) and **Policy and programs › App content**:

### Privacy policy (required)
A public URL is mandatory. The in-app text in `src/app/(app)/settings/legal.tsx` is a **template**; host a reviewed version (e.g. GitHub Pages) and enter the URL.

### Data safety — answers matching the current implementation

| Question | Answer |
|---|---|
| Collects or shares user data? | **Collects** yes; **shares** no (no third-party sharing beyond service providers) |
| Encrypted in transit? | Yes (HTTPS to Firebase and Cloudinary) |
| Users can request deletion? | Yes — in-app *Delete account* |
| Personal info | **Name, Email address** — collected, for *Account management*; required for signed-in users |
| Financial info | **Other financial info** (transactions, budgets, optional salary) — collected, for *App functionality*; optional (guest mode) |
| Photos | **Photos** (receipts, profile picture) — collected, *App functionality*, optional |
| App activity / device IDs / location / analytics | Not collected (the app has no analytics or ads SDK) |

Also provide a **data deletion URL** or instructions (in-app: Settings › Delete account).

### Other declarations
- **Ads:** No ads.
- **Content rating:** complete the questionnaire (category *Utility/Productivity*; no objectionable content) → typically *Everyone*.
- **Target audience:** 18+ recommended for a finance app.
- **Financial features declaration:** state the app is a personal budgeting tool without lending, payments or money transfers.
- **Account deletion:** provide the web/instructions requirement.

## 5. Production

Testing › Closed testing (meet tester requirements) → **Production** › Create release › promote the tested build › **Send for review**. Review usually takes from hours to several days.

Next: [28 — Apple App Store publishing](28-app-store.md)
