# functions/ — server side (owner: Alaa)

Contains the `sendEmail` function: it sends the e-mails of the platform through SMTP (nodemailer).
The SMTP password exists ONLY here, as server secrets. It is never in the Angular app or in the repository.

## What it does
`POST` with `Authorization: Bearer <Firebase ID token>` and JSON `{ "to", "template", "data" }`.
- no token / bad token -> 401, not POST -> 405, bad address / unknown template / bad data -> 400
- sender not allowed -> 403 (`src/permissions.ts`): an admin may send everything; `account-approved`, `account-rejected` and `contact-reply` are admin only; anybody may e-mail their own address; an approved company or provider may also send `order-confirmation`, `rental-update`, `booking-update` and `quote-received` to customers. The role comes from the `users` collection (never from the browser).
- more than 20 e-mails per user per hour -> 429 (the counter lives in one server instance's memory)
- SMTP failure -> 502 (the reason is not sent to the browser)
The body is never logged.

## Files
`src/index.ts` (the function, secrets, SMTP) · `src/send-email.ts` (the rules) · `src/templates.ts` (8 templates, EN and AR) · `src/validation.ts` · `src/rate-limit.ts` · `src/*.spec.ts` (tests)

## Local development (no deploy, no Blaze plan)
`npm start` also starts `scripts/mail-server.mjs` (Wadea). It imports the files of `src/` here and sends the e-mails through SMTP with `SMTP_USER` / `SMTP_PASS` from the local `.env`. See `docs/LOCAL-EMAIL.md`.
Because of that, keep these files free of `firebase-admin`, `firebase-functions` and `nodemailer` (only `index.ts` may use them), and do not rename them or the exports `handleSendEmail` and `RateLimiter`: `send-email.ts`, `rate-limit.ts`, `templates.ts`, `validation.ts`, `permissions.ts`, `email-types.ts`.
The local server does not check the Firebase login; the real function (below) does.

## First setup of the real function (only if the site goes online)
1. `cd functions` then `npm install`, `npm test`, `npm run build`.
2. Wadea must put the project on the Firebase **Blaze** plan and add `functions` to `firebase.json` (see the request file in `team/requests/`).
3. Set the secrets (the CLI asks for the value; never write a password in a chat or a file):
   `firebase functions:secrets:set SMTP_HOST` · `SMTP_PORT` (587 or 465) · `SMTP_USER` · `SMTP_PASS` · `SMTP_FROM` (e.g. `Smart Event <you@example.com>`)
4. `npm run deploy`. Copy the URL of `sendEmail` and send it to Wadea (he fills `emailApiUrl` in `environment.ts`).

## Test with a real mailbox
Use a personal mailbox with an "app password" (Gmail: smtp.gmail.com, port 587) or a test inbox service like Mailtrap.
Log in to the app, call `EmailService.send(...)` and check the inbox. Without a token the function must answer 401.
