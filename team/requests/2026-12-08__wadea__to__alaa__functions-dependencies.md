# Request: dependencies for the `functions/` server folder

- **From:** Wadea
- **To:** Alaa (owner of `functions/**`)
- **Date:** 2026-12-08

## What I need you to do

The browser libraries are installed in the root `package.json`. The server side lives in `functions/`, which is your zone, so please create `functions/package.json` yourself as part of your SMTP task (`npm run task -- smtp-email`) and install:

| Package | Why |
|---|---|
| `firebase-functions` | the Cloud Functions runtime |
| `firebase-admin` | check the Firebase ID token of the caller, read/write server-side data |
| `nodemailer` | send the e-mails through SMTP (credentials only as server secrets, never in the browser) |
| `@simplewebauthn/server` | verify fingerprint / Face ID (passkey) logins for Eyad's `core/auth` (agree the endpoint names with Eyad) |

## Why

- SMTP passwords and any server secret must never be in the Angular app.
- Passkey login can only be trusted when the server verifies the signature.

## Notes

- Outbound SMTP from Cloud Functions needs the Firebase **Blaze** plan: Wadea decides about the plan.
- Keep the code simple and readable (RULES §7.1).
