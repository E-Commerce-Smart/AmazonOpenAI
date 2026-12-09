# Firebase setup (Eyad creates the project; Wadea pastes the config and must be Owner)

Firebase gives us two things:

| Part | What we use it for | Who writes the code |
|---|---|---|
| **Authentication** | Email + password and Google login, password reset | Eyad (`src/app/core/auth`) |
| **Realtime Database** | ALL our data: every collection (`data/<collection>/<id>`) and the **fingerprint / Face ID passkeys** (`passkeys/<uid>`) | Wadea (`src/app/core/firebase`, repositories); Eyad for the passkeys |

The repositories read and write `data/<collection>` for everyone; the rules are in `database.rules.json`.
Only `core/` (auth and the repositories) talks to Firebase. Pages read the user through `AuthService`.

## 1. Create the project (Eyad, about 10 minutes, Firebase console)

1. Open <https://console.firebase.google.com> → **Add project** (Google Analytics is not needed).
2. **Project settings → Your apps → Web (`</>`)** → register an app. Copy the config values.
3. **Build → Authentication → Get started → Sign-in method**: enable **Email/Password** and **Google**.
4. **Authentication → Settings → Authorized domains**: `localhost` is there already; add the real domain later.
5. **Build → Realtime Database → Create database**: pick the location closest to the users, start in **locked mode**. Copy the database URL (it looks like `https://<project>-default-rtdb.<region>.firebasedatabase.app`).

## 2. Send the config to Wadea

Add Wadea's Google account as **Owner** (Project settings → Users and permissions) and send him the config values. `src/environments/environment.ts` is a frozen file, so **Wadea pastes them** (the Firebase web config is public by design; never send or commit any secret such as a service-account key):

```ts
firebase: {
  apiKey: '...', authDomain: '<project>.firebaseapp.com', projectId: '<project>', appId: '...',
  databaseURL: 'https://<project>-default-rtdb.<region>.firebasedatabase.app',
},
```

Wadea also puts the project id in `.firebaserc` (`"default": "<project>"`).

## 3. Publish the security rules (Eyad)

The rules are in `database.rules.json` (they are the same text you can paste into **Realtime Database → Rules**). Two ways:

- **By hand:** copy the file into the console's Rules tab and press **Publish**.
- **By command** (needs a Google login, run it only on your own machine):

```powershell
npx firebase-tools login
npx firebase-tools deploy --only database
```

What the rules do:

- Nobody can read or write anything by default.
- A signed-in user can read and write **only** `passkeys/<their own uid>/...`, and only records with the right shape.
- `passkeyChallenges` is closed to browsers. Only the server (`functions/`, Admin SDK) uses it.
- `users`: a person can create only THEIR OWN record (`uid` = their Firebase uid) as `customer` + `active`, or as `company` / `provider` + `pending`. They can change their own record, but never `role`, `status` or `uid`, and `companyId` only once, to a company they own. Nobody can make themselves `admin`.
- `companies`: a new company must be `pending`. The owner can edit it but never `status`, `approvedAt` or `ownerUserId`.
- **Admins:** only an admin can change those protected fields (approve companies, suspend users). An admin is a Firebase uid listed in `admins/<uid>: true`. Add it by hand in the console (Realtime Database, root, **+**, name `admins`, then `<uid>` = `true`). The browser can never write `admins`.
- Other collections still allow any signed-in user to write (a known gap, fine for the demo): `orders`, `rentals`, `payments`, ...

## 4. How the data looks (Realtime Database)

```
passkeys
  <uid>
    <credentialId>
      credentialId, publicKey, counter, transports[], deviceName, createdAt, lastUsedAt
passkeyChallenges        (server only)
  <uid>  { challenge, expiresAt }
```

The TypeScript shape is `PasskeyRecord` in `src/app/core/firebase/passkey-record.model.ts` and every path is built by `databasePaths` (never type a path by hand).

```ts
import { RealtimeDbService, databasePaths, type PasskeyRecord } from '@core/firebase';

private readonly db = inject(RealtimeDbService);
await this.db.write(databasePaths.passkey(uid, record.credentialId), record);
const mine = await this.db.read<Record<string, PasskeyRecord>>(databasePaths.passkeys(uid));
```

## 5. Fingerprint / Face ID: what to know

- Browsers talk to the device sensor through **WebAuthn passkeys** (library `@simplewebauthn/browser`). The browser cannot say if it was a finger or a face, so we store a name the user types (`deviceName`).
- It only works on `https` or `localhost`.
- **Mode A (first version, no server):** after a normal login the user enables the sensor; we store the passkey record under their uid; later the sensor unlocks the saved Firebase session. This is a convenience, not a new password.
- **Mode B (fully server-verified):** a Cloud Function checks the WebAuthn signature (`@simplewebauthn/server`) and returns a Firebase custom token. It needs the **Blaze** plan and Alaa's `functions/` folder. When Mode B is built, change the `passkeys` `.write` rule to `false`, so only the server writes credentials.
- A "face recognition by camera" login is **not** Face ID, is easy to spoof in a browser, and is not planned.

## 6. Check that it works

1. `npm start`, then in the browser console nothing mentions Firebase errors.
2. Register a test user (Eyad's page) → **Authentication → Users** in the console shows it.
3. In **Realtime Database → Data** a signed-in test user can create `passkeys/<their uid>/...`; writing to another uid is rejected (use the **Rules playground** to try it).

## 7. Costs and limits (free Spark plan)

- Authentication email/password and Google: free.
- Realtime Database: 1 GB stored, 10 GB/month download: plenty for passkeys.
- Cloud Functions (Mode B, SMTP): need the Blaze (pay as you go) plan. Wadea and Eyad decide this before the server parts are built.
