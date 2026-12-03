# 12. Firestore database configuration

## Create the database

1. Firebase console › **Build › Firestore Database › Create database**.
2. Database ID: keep **(default)** (the app uses the default database).
3. Location: choose a region close to users, e.g. **asia-southeast1 (Singapore)** — matches the Cloud Functions region. *The location cannot be changed later.*
4. Security rules: choose **Start in production mode** (deny all). Spendy's real rules are deployed in the next step.
5. **Create**.

**What you should see:** an empty Data tab.

## Deploy rules and indexes

**What:** uploads `firestore.rules` and `firestore.indexes.json` (no composite indexes are needed; the sync pull query orders by `serverUpdatedAt` then document ID, which single-field indexes cover). **Where:** project root. **OS:** all.

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

**Success:**
```
✔  cloud.firestore: rules file firestore.rules compiled successfully
✔  firestore: released rules firestore.rules to cloud.firestore
✔  Deploy complete!
```

**Errors**

| Error | Fix |
|---|---|
| `No project active` | `firebase use --add` ([Firebase project](09-firebase-project.md)). |
| Rules compile error with line number | Check the edited rule; run `npm run test:rules` locally first. |
| `Cloud Firestore API has not been used` | Create the database in the console first, then retry. |

## Client connection

`src/services/firebase/app.ts` calls `initializeFirestore(app, { experimentalAutoDetectLongPolling: true })` — long-polling detection helps on mobile networks/proxies that break gRPC streaming. Firestore offline persistence is **not** used; SQLite is the offline store.

## Verify

1. Sign in with Google in the app and add a transaction.
2. Firestore › Data: `users/{uid}/transactions/{id}` appears within a few seconds while online. The fields include `syncVersion: 1` and `serverUpdatedAt` (server timestamp).
3. Firestore › **Rules** tab › **Rules Playground**: simulate a `get` on `/users/someone-else/transactions/x` as your uid — expect **Denied**.

Next: [Firestore data model](13-firestore-data-model.md)
