# Answer to: camera face login

- **From:** `wadea`
- **To:** `eyad`
- **About:** `team/requests/2026-12-08__eyad__to__wadea__camera-face-login.md`
- **Decision:** **YES, as a convenience only.** Face unlock is required for the project.
- **Status:** answered (the library is installed on branch `wadea/auth-face-library`; pull `dev` after it is merged)

## What Wadea did (in his own files)
- Installed the library `@vladmandic/human` (`package.json`, lockfile).
- `angular.json` now serves its models at `/models/human/` (blazeface, facemesh, faceres, antispoof, liveness).
- Added it to RULES §7.2 and changed your task prompt (`npm run task -- auth-foundation`, step "CAMERA FACE UNLOCK").

## What you build (only inside `src/app/core/auth/` and `src/app/features/auth/`)
1. `face-unlock.service.ts` (+ spec, tests mock `Human`): `isSupported()`, `enable()`, `unlock()`, `remove()`.
2. A button "Unlock with face" next to the passkey button on the login page, and "Enable face unlock" after a normal login (with a short consent text).
3. A short section in `core/auth/README.md`.

## The rules (all of them are in your task prompt)
- It is an **app lock** for a session that is already saved on THIS device. A face match only lets the saved Firebase session through. It never signs anybody in alone and never replaces the password or the passkey.
- The face template (the numbers, never a photo or video) is stored **only on the device** (IndexedDB / localStorage). **Never in the database**, never sent anywhere, never logged. Delete it when the user turns it off and when that account signs out.
- Anti-spoof and liveness must pass on the same frame, exactly one face, a named `FACE_MATCH_THRESHOLD` (start 0.6), 3 tries, then the password or passkey.
- The library is about 2 MB: load it with a dynamic `await import('@vladmandic/human')` only when the user presses the face button. In tests use `vi.mock('@vladmandic/human', ...)` with a fake class (the real Node build cannot run in tests).
- Stop the camera right after each scan. Hide the button when there is no camera or no permission.
- Say it honestly in the UI and README: face unlock is a convenience, passkeys are the secure option.
- No `npm install`, no edits to `package.json`, `angular.json` or any file outside your zone.

## Ready prompt for your AI assistant
> Read RULES.md first. Work for Eyad on a new branch from the latest `dev` (`npm run sync`, `npm run branch -- auth-face-unlock`). Build the camera face unlock exactly as described in `npm run task -- auth-foundation` (step "CAMERA FACE UNLOCK") and in `team/requests/2026-12-08__wadea__to__eyad__camera-face-login-answer.md`. Use `import { Human } from '@vladmandic/human'` with `modelBasePath: '/models/human/'`. Store the template only on the device. Write tests that mock Human (match, no match, spoof, two faces, no camera, 3 failed tries, remove). Run `npm run verify` before pushing.
