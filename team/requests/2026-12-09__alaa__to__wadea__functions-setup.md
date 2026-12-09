# Request: set up the `functions/` deploy (firebase.json, Blaze plan, email URL)

- **From:** Alaa
- **To (owner of the files):** Wadea
- **Files you need changed:** `firebase.json` (add the `functions` block), `src/environments/environment.ts` (`emailApiUrl`), `.gitignore` is not needed (I added `functions/.gitignore`)
- **Date:** 2026-12-09
- **Blocking?** Yes for real e-mails on the live site. The app keeps working with the console mock until then.
- **Status:** open

## What and why
The e-mail server function `sendEmail` is written in `functions/` (branch `alaa/email-smtp`).
To deploy it Firebase needs to know the folder, and sending e-mail needs the **Blaze** plan.

## Exact changes
1. `firebase.json`: add
   ```json
   "functions": [{ "source": "functions", "codebase": "default", "predeploy": ["npm --prefix functions run build"] }]
   ```
   (keep the existing `database` block).
2. Put the Firebase project on the **Blaze** plan (your decision).
3. After I deploy, I send you the URL of `sendEmail`; please put it in `environment.emailApiUrl` instead of `https://REPLACE_ME/sendEmail`.
4. `database.rules.json`: under `data` → `users` add `".indexOn": ["uid"]`. The function looks up the caller's role with `orderByChild('uid')`; without the index Firebase logs a warning and downloads the whole collection each time.
5. (No Hosting rewrite is needed: the `/api/ai` function was cancelled, so only `sendEmail` lives in `functions/` for now.)

## Done when
`EmailService.send(...)` from the running app delivers a real e-mail, and a request without a login answers 401.
