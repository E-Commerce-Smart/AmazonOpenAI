# Change request

- **From:** `eyad`
- **To (owner of the file):** `wadea` (npm packages, and the decision about the rules / task prompt)
- **Files you need changed:** `package.json` and `package-lock.json` (a face-recognition library), plus a decision on RULES / the `auth-foundation` task prompt.
- **What and why:** Eyad would like a second login option next to the fingerprint / Face ID passkey: open the camera, scan the face, and unlock the saved session when it matches. The passkey part is built and works (`AuthService.enablePasskey()` / `loginWithPasskey()`), but the laptop used for development has no camera or fingerprint sensor.
  The `auth-foundation` task prompt (step 8) says NOT to build a camera face login, because it is not the same as Face ID and is easy to spoof in a browser (a photo or video of the face may be enough, the check runs in the browser, and nothing is verified by a server). It also needs a face-recognition library that is not installed, and it means storing a face template (biometric data) in the database.
  So this is your decision, not Eyad's. Please answer one of these:
  1. **No** (recommended by the task prompt). Eyad keeps passkeys only.
  2. **Yes, as a convenience only**: which library to install, where the face template may be stored, and that it must never replace the password or the passkey.
- **Exact change wanted:** none yet. If the answer is yes, add the chosen library to `package.json` / lockfile and tell Eyad in this file; Eyad builds the rest inside `src/app/core/auth/` and `src/app/features/auth/`.
- **Blocking?** no. Eyad continues with email, Google and passkeys, and can add "use my phone through a QR code" to the passkey button, which needs no new package.
- **Status:** open
