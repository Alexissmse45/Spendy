# 15. Firebase Emulator Suite setup and testing

`firebase.json` configures Auth (9099), Firestore (8080), Functions (5001) and the Emulator UI (4000), bound to `0.0.0.0` so phones on your LAN can connect.

Requirements: Firebase CLI (`npm install -g firebase-tools`) and **Java 11+**.

## Run the rules tests (most common use)

```bash
npm run test:rules
```

See [Security Rules](14-firestore-security-rules.md#test-the-rules-locally). Uses project ID `demo-spendy-rules` — a `demo-` project needs no real Firebase project or login.

## Start the emulators for manual testing

**What:** starts all configured emulators with the demo project `demo-spendy`. **Where:** project root. **OS:** all.

Build functions first so the Functions emulator can load them:

```bash
npm --prefix functions run build
npm run emulators
```

**Success:**
```
✔  All emulators ready! It is now safe to connect your app.
│ Authentication │ 0.0.0.0:9099 │
│ Functions      │ 0.0.0.0:5001 │
│ Firestore      │ 0.0.0.0:8080 │
View Emulator UI at http://127.0.0.1:4000/
```

To emulate Cloudinary signing, create `functions/.env` and `functions/.secret.local` (see [Cloud Functions](16-cloud-functions.md)); otherwise functions start but signing returns `failed-precondition`.

Alternative from `functions/`: `npm run serve` (builds, then starts functions, firestore and auth emulators for your **active** Firebase project).

## Point the app at the emulators

In `.env`:

```
EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true
EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2        # Android emulator
# EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=192.168.1.10  # physical device: your computer's LAN IP
# EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1     # iOS Simulator
EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-spendy
```

Restart Metro with `npx expo start --dev-client --clear`. `src/services/firebase/app.ts` then calls `connectAuthEmulator`, `connectFirestoreEmulator` and `connectFunctionsEmulator`.

Note: real Google Sign-In returns a Google ID token that the Auth emulator accepts as an unverified credential; for local experiments it is simpler to test sync logic with `npm run test:rules` and the unit tests.

**Windows firewall:** allow inbound TCP 8080, 9099, 5001 for Node/Java when prompted, or the device can't reach the emulators.

## Common errors

| Error | Fix |
|---|---|
| `Could not start Firestore Emulator, port taken` | Another emulator is running; stop it or change the port. |
| App hangs on sync with emulators on | Wrong `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST`; from Android emulator use `10.0.2.2`. |
| Functions emulator: `Failed to load function definition` | Run `npm --prefix functions run build` first; check `functions/lib/index.js` exists. |

Next: [Cloud Functions](16-cloud-functions.md)
