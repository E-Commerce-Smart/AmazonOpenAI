# Authentication (`@core/auth`) — owner: Eyad

Firebase Auth proves **who** the person is. Everything else about them (role, status, company) is the `users` record in Firebase Realtime Database, found by `uid`. Nothing here uses MockAPI.

## Read the current user (any page)
```ts
private readonly auth = inject(AuthService);
this.auth.profile();         // the `users` record, or null
this.auth.role();            // 'customer' | 'company' | 'provider' | 'admin' | null
this.auth.isAuthenticated(); // logged in
this.auth.isActive();        // status === 'active' (company / provider start as 'pending')
await this.auth.whenReady(); // wait until Firebase said who is logged in (guards do this)
```
Logout: `this.auth.logout()`.

## What a page must NEVER do
- No role logic of its own, no writing the `users` collection, no Firebase imports, no passwords or tokens anywhere.
- Never let somebody choose the role `admin`: `AuthService.register` refuses it. Admins are set directly in the database.

## Protect a route
Pages are protected in the (frozen) `app.routes.ts` with `authGuard` or `roleGuard('company', 'provider')` from `@core/auth/guards`.
Need a guard on a route? Send Wadea a request file in `team/requests/` (he owns `app.routes.ts`) and tell Eyad.

## What AuthService does
- `register(...)`: Firebase account + `users` record + (company / provider) a `companies` record with status `pending`. Companies are signed out until an admin approves them. If a step fails, what was already saved is removed.
- `login`, `loginWithGoogle`, `resetPassword`: errors are `AuthError` with a friendly message (`toAuthError`), never raw Firebase codes. Wrong email and wrong password give the same message.
- First Google login creates an active `customer` profile. Pending / suspended / rejected accounts are signed out with a clear reason.

## Fingerprint / Face ID (passkeys, Mode A — no server)
- `passkeySupported()`: false when the browser has no WebAuthn or the page is not https / localhost. The login page hides its button then.
- `enablePasskey()` (while logged in): the device checks the finger / face, we save a `PasskeyRecord` at `passkeys/<uid>/<credentialId>` (rules: only your own uid) and set `biometric.passkeyEnabled` on the user. This browser remembers `{ uid, credentialId, isLocked }` in `localStorage` (no password, no token).
- `logout()` on a browser with a passkey **keeps the Firebase session but locks it**: the app shows the person as logged out (also after a reload). `loginWithPasskey()` asks the sensor and unlocks that saved session.
- `signOutCompletely()` ("Use another account") ends the Firebase session and forgets the passkey of this browser.
- It is a convenience gate: the sensor unlocks a session that Firebase already holds, so it cannot log in somebody who never logged in on this browser. The browser cannot tell a finger from a face, so `faceEnabled` stays false.

## Mode B (later, needs a server)
A fully server-verified passkey login needs a Cloud Function (Blaze plan, `functions/` is Alaa's) that checks the signature with `@simplewebauthn/server`, keeps the challenge in `passkeyChallenges` and returns a Firebase custom token. Then the `passkeys` `.write` rule becomes `false`. Not built.

## Not planned
Face recognition by camera: it is not the same as Face ID and is easy to spoof in a browser.
