# Local e-mail (SMTP with the .env file)

Real e-mails while you develop, without Firebase Blaze and without deploying anything.

## How it works
1. The app calls `EmailService.send(...)` as usual. While you run `npm start`, it posts to `/api/email`.
2. The dev proxy (`proxy.conf.mjs`) forwards that to a small local mail server (`scripts/mail-server.mjs`). `npm start` starts it for you.
3. The mail server uses the same templates and rules as the real function in `functions/src` and sends the e-mail through SMTP.
4. The SMTP password is only in your local `.env` file (git-ignored). It is never in the Angular code.

It does NOT check the Firebase login (the real function does) and listens only on `127.0.0.1`, so only your own computer can use it. It is for development only: on a real site use Alaa's `functions/` function.

## Set it up (Gmail)
1. Turn on 2-step verification for the Gmail account, then create an **app password** (Google Account, Security, App passwords).
2. In `.env` add:
   ```
   SMTP_USER=you@gmail.com
   SMTP_PASS=<the 16-letter app password>
   ```
   (`SMTP_HOST` is `smtp.gmail.com` and `SMTP_PORT` is `587` by default. Other providers: set them too.)
3. Run `npm start`. The terminal shows `[mail-server] ... sending through smtp.gmail.com as you@gmail.com`.
4. Do something that sends an e-mail and check the inbox.

Without `SMTP_USER` / `SMTP_PASS` nothing fails: the e-mail is only printed in the terminal (`[mail-server] no SMTP settings ...`).
Gmail allows about 500 e-mails a day. Run `npm install` after pulling this change (it adds `nodemailer`).
