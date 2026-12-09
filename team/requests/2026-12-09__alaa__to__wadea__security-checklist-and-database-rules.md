# Request: security review results — add `docs/security-checklist.md` and tighten `database.rules.json`

- **From:** Alaa
- **To (owner of the files):** Wadea
- **Files you need changed:** `docs/security-checklist.md` (new, docs/ is your zone), `database.rules.json`
- **Date:** 2026-12-09
- **Blocking?** No for development. YES before a real release: with the current rules anybody who has an account can make themselves admin.
- **Status:** partly done (2026-12-09, Wadea): `docs/security-checklist.md` added; `users` and `companies` rules protect role, status and ownership (admins are the uids in `admins/<uid>`); `.indexOn: ["uid"]` added. Still open: `orders`, `rentals`, `payments`, `contracts`, reading `users`. They wait for Eyad's decision to key `users` by uid; this file stays until then.

## What and why
I ran the security review of the whole app (`npm run task -- security-review`). Below is the checklist to save as
`docs/security-checklist.md`, and the one serious finding that is in your file (`database.rules.json`).

## Exact change wanted

### 1. Add this file: `docs/security-checklist.md`
(Run it again before every release. Date of the first review: 2026-12-09.)

| # | Check | Result | Owner of a fix |
|---|---|---|---|
| 1 | No secret or key in the repo (search `apiKey`, `secret`, `password`, `nvapi-`, `sk-`, private keys) | OK. The only hit is the Firebase web `apiKey` in `src/environments/environment.ts`: public by design. `NVIDIA_API_KEY` is only in the local `.env` (git-ignored) and read by `proxy.conf.mjs`. SMTP secrets exist only as Firebase secrets for `functions/`. | — |
| 2 | AI keys never reach the browser | OK in the code. Open: the real site still needs a server function at `/api/ai` (the dev proxy does not exist in production). | Wadea |
| 3 | No page writes `role`, `status` or `companyId` of a user outside the auth pages and the admin approval pages | OK. Only `core/auth` (Eyad), `admin-users`, `admin-companies` (Alaa) write them. `my-profile` writes only name, phone and avatar (it uses a whitelist, tested). | — |
| 4 | Every route in `team/pages.json` and `team/modules.json` matches its `access` value | OK for all 59 pages and 31 modules: `authenticated` → `authGuard`, `company` → `roleGuard('company','provider')`, `admin` → `roleGuard('admin')`. See finding B about suspended users. | Eyad |
| 5 | Forms validate, and no user text is rendered with `innerHTML` | OK. No `innerHTML`, `bypassSecurityTrust*`, `eval` anywhere in `src/`. Alaa's pages use typed reactive forms with validators. | — |
| 6 | Payments stay mock, no card data | OK. No card number / CVV field anywhere in `src/app/features`. Payments have `mock: true`. | — |
| 7 | The e-mail function cannot be used as a spam relay | OK since 2026-12-09: it checks the Firebase ID token, the role and status of the caller, a per-template permission (`functions/src/permissions.ts`), a stricter address check and a rate limit. | — |
| 8 | Database rules protect the data | **FAILS**, see finding A. | Wadea |

### 2. Finding A (HIGH) — `database.rules.json` lets every signed-in user write everything
Today `data/users`, `data/companies`, `data/products`, `data/contracts`, `data/orders`, ... all have
`".write": "auth != null"`. So any person with an account can, from the browser console:
- set `role: 'admin'` and `status: 'active'` on their own user record (and approve their own company),
- edit or delete other people's contracts (with the signature images), orders, payments and events,
- read every user's e-mail and phone (`data/users` is readable by every signed-in user).

The browser checks (guards, `canEdit`, ...) are only UX. A real fix needs rules. A possible first step that needs no server:
1. Key `data/users/<uid>` by the Firebase uid (so a rule can say `$uid === auth.uid`) — this needs Eyad, see his request file.
2. `data/users/$uid`: `.write` only if `auth.uid === $uid` AND `newData.child('role').val() === data.child('role').val()` AND the same for `status` and `companyId`, or if the caller is an admin (`root.child('data/users/' + auth.uid + '/role').val() === 'admin'`). Admin approval pages then keep working.
3. `data/contracts`, `data/orders`, `data/rentals`, `data/payments`: `.read` and `.write` only for the owner side (`customerId` / `userId`) or the company side, or an admin. This needs `.indexOn` and a `.validate`, so a short design talk is worth it.
4. `data/contactMessages` write is allowed for anybody who is not signed in: add a `.validate` with a maximum length so it cannot be used to fill the database.

I did not touch `database.rules.json` (your file). I can write the exact rule text with you once Eyad decides about the `users/<uid>` key.

### 3. Already requested earlier (not repeated here)
`firebase.json` `functions` block, Blaze plan, `emailApiUrl`, and `.indexOn: ["uid"]` — see `2026-12-09__alaa__to__wadea__functions-setup.md`.

## Meanwhile
Everything in my zone is finished and tested; the app works as before.
