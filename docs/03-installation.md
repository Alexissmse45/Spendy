# 3. Cloning and installing dependencies

## 1. Clone the repository

**What:** downloads the source. **Where:** the folder that should contain the project. **OS:** all.

```bash
git clone <your-repository-url> spendy
cd spendy
```

**Success:** `Cloning into 'spendy'... done.` and a `spendy/` folder containing `package.json`, `app.config.ts`, `src/`.

**Errors:** `Permission denied (publickey)` → use the HTTPS URL or add your SSH key to your Git host.

## 2. Install app dependencies

**What:** installs the exact versions pinned in `package.json` (Expo SDK 58 compatible). **Where:** `spendy/` (project root). **OS:** all.

```bash
npm install
```

**Success:** ends with `added N packages, and audited N packages`. Warnings such as `npm warn allow-scripts … have install scripts not yet covered` and `N vulnerabilities` are informational and do not stop the install.

**Common errors**

| Error | Fix |
|---|---|
| `ERESOLVE could not resolve` | Make sure you did not add packages with plain `npm install <pkg>`. Add Expo-related packages with `npx expo install <pkg>`, which picks SDK-compatible versions. As a last resort: `npm install --legacy-peer-deps`. |
| `EACCES` / `EPERM` on Windows | Close editors/Metro holding files in `node_modules`, then retry. |
| Very slow / network timeouts | Retry; check proxy (`npm config get proxy`). |

To add a dependency later, always use:

```bash
npx expo install <package-name>
```

## 3. Install Cloud Functions dependencies

**What:** installs `firebase-functions`, `firebase-admin`, `cloudinary` and TypeScript for the backend. **Where:** `spendy/functions/`. **OS:** all.

```bash
cd functions
npm install
cd ..
```

**Success:** `added N packages`. Required only if you deploy or emulate functions.

## 4. Verify the installation

**What:** typechecks, lints, runs unit tests and Expo's dependency checks. **Where:** project root. **OS:** all.

```bash
npm run typecheck
npm run lint
npm test
npm run doctor
```

**Success looks like:**

- `typecheck`: no output, exit code 0.
- `lint`: no problems listed.
- `test`: `Test Suites: 6 passed, 6 total` / `Tests: 85 passed, 85 total`.
- `doctor`: `20/20 checks passed. No issues detected!` (count can vary by `expo-doctor` version).

**Errors:** `doctor` reporting mismatched versions → run `npx expo install --fix`.

Next: [Environment configuration](04-environment-configuration.md)
