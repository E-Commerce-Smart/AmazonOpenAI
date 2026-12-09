# Security checklist

Run it again before every release. First review: 2026-12-09 (Alaa). Rules updates: 2026-12-09 and 2026-12-10 (Wadea, after Alaa's rules review).

| # | Check | Result | Owner of a fix |
|---|---|---|---|
| 1 | No secret or key in the repo (search `apiKey`, `secret`, `password`, `nvapi-`, `sk-`, private keys) | OK. The only hit is the Firebase web `apiKey` in `src/environments/environment.ts`: public by design. `NVIDIA_API_KEY` is only in the local `.env` (git-ignored) and read by `proxy.conf.mjs`. SMTP secrets exist only as Firebase secrets for `functions/`. | — |
| 2 | AI keys never reach the browser | OK. The key is only used by the dev proxy on the developer's machine. There is no production AI server: the real AI works only with `npm start` (decision: the demo runs locally; the mock AI is used elsewhere). | — |
| 3 | No page writes `role`, `status` or `companyId` of a user outside the auth pages and the admin approval pages | OK. Only `core/auth` (Eyad), `admin-users`, `admin-companies` (Alaa) write them. `my-profile` writes only name, phone and avatar (whitelist, tested). | — |
| 4 | Every route matches its `access` value in `team/pages.json` and `team/modules.json` | OK for all 59 pages and 31 modules: `authenticated` → `authGuard`, `company` → `roleGuard('company','provider')`, `admin` → `roleGuard('admin')`. Open: suspended users (finding B in the Eyad request). | Eyad |
| 5 | Forms validate, and no user text is rendered with `innerHTML` | OK. No `innerHTML`, `bypassSecurityTrust*`, `eval` anywhere in `src/`. | — |
| 6 | Payments stay mock, no card data | OK. No card field anywhere in `src/app/features`. Payments have `mock: true`. | — |
| 7 | The e-mail function cannot be used as a spam relay | OK: it checks the Firebase ID token, role and status, a per-template permission, the address and a rate limit. | — |
| 8 | Database rules protect the data | **PARTLY.** `users`, `companies`, the catalog, reviews, comments, reactions and `contactMessages` are protected (see below). The money and booking collections still allow any signed-in user to write. | Wadea / Eyad |

## Database rules (`database.rules.json`)

Done on 2026-12-09:
- `users`: a person can create only their own record (`uid` = their Firebase uid) as `customer` + `active`, or `company` / `provider` + `pending`. They can change their own record but never `role`, `status` or `uid`; `companyId` only once, to a company they own. `.indexOn: ["uid"]` makes the lookup by uid fast.
- `companies`: a new company must be `pending`. The owner can edit it, but never `status`, `approvedAt` or `ownerUserId`.
- Catalog (`products`, `services`, `venues`, `catering`, `packages`): only an admin or the owner of the record's company (`companies/<companyId>/ownerUserId` is the signed-in user) can create, change or delete a record, and a record can never be moved to another company. One exception: any signed-in user may write `quantity` (and `updatedAt`) of a product, because checkout raises the "sold" number.
- `categories` and `siteContent`: admin only.
- `reviews`, `comments`, `reactions`: only their author (`userId` is the user whose `uid` is the signed-in one) or an admin. Any signed-in user may change `likeCount` of a comment.
- `contactMessages`: anybody can send one (create only, with maximum lengths); only an admin can change or delete a message.
- Admins are the uids listed in `admins/<uid>: true`. Add the first one by hand in the Firebase console. The browser can never write `admins`.

Still open (known gaps):
- `orders`, `rentals`, `payments`, `contracts`, `events`, `bookings` ... allow any signed-in user to read and write. A real fix needs the owner ids in the rules (`.validate`, `.indexOn`).
- `users` can be read by every signed-in user (e-mail and phone). Needs the `users/<uid>` key (Eyad) to restrict.
- A second `users` record with an existing uid can still be created. Needs the `users/<uid>` key (Eyad).
- A user can still change their own `email` in `users` (no `.validate` yet), and no size limits exist outside `passkeys` and `contactMessages`.
- The catalog rules were written without the Firebase emulator. Publish them, then try: seller edits own product, a customer cannot edit a price, checkout still raises `sold`.
