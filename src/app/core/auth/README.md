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
- `register(...)`: Firebase account + `users` record + (company / provider) a `companies` record with status `pending`. Companies and providers are not logged in for the app until an admin approves them: their Firebase session stays open only until the sign-up screen calls `finishSetup()` (after the passkey / face offer), which then logs them out (or locks the session when they turned on a passkey or face). If a step fails, what was already saved is removed.
- `login`, `loginWithGoogle`, `resetPassword`: errors are `AuthError` with a friendly message (`toAuthError`), never raw Firebase codes. Wrong email and wrong password give the same message.
- First Google login creates an active `customer` profile. Pending / suspended / rejected accounts are signed out with a clear reason.

## The three ways to log in (login page) and the offer after sign-up
- **Sign-up (every role):** after the account is created the page offers the passkey and the face (both optional, "Not now" skips). `enablePasskey()` and `enableFaceUnlock()` also work for a company that is still `pending`, because `AuthService` keeps it as the account "in setup" until `finishSetup()`.
- **Login:** the person types the email first, then picks (1) **password**, (2) **face** (camera scan) or (3) **passkey** (fingerprint / Face ID). `isSavedAccount(email)` tells the page whether the passkey / face kept on THIS browser belongs to that email. The face and the passkey only unlock the session this browser keeps (see below), so on a new device the person logs in with the password once and turns them on there.

## Fingerprint / Face ID (passkeys, Mode A — no server)
- `passkeySupported()`: false when the browser has no WebAuthn or the page is not https / localhost. The login page hides its button then.
- `enablePasskey()` (while logged in): the device checks the finger / face, we save a `PasskeyRecord` at `passkeys/<uid>/<credentialId>` (rules: only your own uid) and set `biometric.passkeyEnabled` on the user. This browser remembers `{ uid, credentialId, isLocked }` in `localStorage` (no password, no token).
- `logout()` on a browser with a passkey **keeps the Firebase session but locks it**: the app shows the person as logged out (also after a reload). `loginWithPasskey()` asks the sensor and unlocks that saved session.
- `signOutCompletely()` ("Use another account") ends the Firebase session and forgets the passkey of this browser.
- It is a convenience gate: the sensor unlocks a session that Firebase already holds, so it cannot log in somebody who never logged in on this browser. The browser cannot tell a finger from a face, so `faceEnabled` stays false.

## Camera face unlock (convenience only, approved by Wadea 2026-12-08)
**Face unlock is a convenience on this device. Passkeys are the secure option.**
- It is an **app lock** for a session that is already saved on THIS device. The person must first log in normally (password, Google or passkey), then press "Enable face unlock" (the offer shows a consent text). A face match only lets that saved Firebase session through: it never signs anybody in alone and never replaces the password or the passkey.
- `AuthService`: `faceSupported()` (false without a camera API: hide the buttons), `canUnlockWithFace()`, `enableFaceUnlock()`, `unlockWithFace()`, `removeFaceUnlock()` ("Turn off face unlock"). `logout()` locks the session when the passkey or the face is enabled, like for passkeys.
- **Where the face lives:** the template is a list of numbers from `@vladmandic/human` (never a photo or video). It is saved ONLY in this browser (`FaceTemplateStore`, `localStorage`), **never in the database**, never sent anywhere, never logged. `users.biometric.faceEnabled` is only a yes/no for screens. The template is deleted when the person turns it off, on "Use another account", when the Firebase session of that account ends, and when another account logs in on this browser.
- **Matching** (`FaceUnlockService`): exactly one face, anti-spoof AND liveness must both pass on the same picture (`MIN_REAL_PERSON_SCORE`, 0.5), then `human.match.similarity()` must reach `FACE_MATCH_THRESHOLD` (0.6). After `MAX_FACE_TRIES` (3) pictures that do not match we stop and ask for the password or the passkey. The camera is stopped right after every picture.
- **The scan window** (`features/auth/components/face-scan-dialog.component.ts`): pressing "Unlock with face" (or "Enable face unlock") opens a window with the live camera in a circle and a scanning ring. It shows "Try 1 of 3", then a green check ("Face recognized", the person goes in after a short pause) or a red cross (message + "Try again" / "Use password instead"). `unlockWithFace()` / `enableFaceUnlock()` accept `{ preview, signal, onTry }`: the `<video>` to show the camera in, an `AbortSignal` (Cancel, Escape or closing the window stops the scan and releases the camera) and a callback for the try counter.
- **Size:** the library is about 2 MB, so `FaceEngineApi` loads it with a dynamic `import()` only when a face button is pressed. Its models are served at `/models/human/` (angular.json, Wadea).
- **Honest limits:** the check runs in the browser, so somebody who controls the page can skip it; the real protection is that only a session Firebase already holds can be unlocked. The two scores (0.5) and the threshold (0.6) were set from the library's advice, not tuned on many real cameras: if real faces are refused too often, adjust the named constants.

## Mode B (later, needs a server)
A fully server-verified passkey login needs a Cloud Function (Blaze plan, `functions/` is Alaa's) that checks the signature with `@simplewebauthn/server`, keeps the challenge in `passkeyChallenges` and returns a Firebase custom token. Then the `passkeys` `.write` rule becomes `false`. Not built.

## Not planned
Logging in with the face ALONE (no saved session): not possible without a server, and easy to spoof in a browser.
