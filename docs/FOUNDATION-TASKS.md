# Foundation tasks (GENERATED from team/prompts/*.json — do not edit)

These are the big base tasks. Everyone else builds on them, so they come first.

# READY PROMPT — Foundation task: GitHub: repository, protection, CODEOWNERS

> Owner: **Wadea**. Read RULES.md first.

**Why:** Make the repo safe so that nobody can merge a conflict or an out-of-zone change.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Make the repo safe so that nobody can merge a conflict or an out-of-zone change.

## Minimum result (what counts as "done enough")
Repo on GitHub, protected dev and main, CODEOWNERS review required, team invited.

## How to test it
- Open a PR touching an out-of-zone file from a teammate account: it cannot be merged without the zone owner's approval.
- A PR behind main cannot be merged.

## Connects with
- Everything: all other tasks are delivered through PRs

## Steps
1. git init, create the GitHub repository, push the first commit to main, then create the `dev` branch from it and make `dev` the default branch in Settings > Branches.
2. Fill the `github` username of all 7 members in team/profiles (each member runs `npm run onboard`, or you edit their profile), then `npm run gen` to write .github/CODEOWNERS. Commit.
3. Branch protection for BOTH dev and main (main only changes by a reviewed PR from dev): require a pull request, require CODEOWNERS review, require branches to be UP TO DATE before merging, block force pushes and deletions, include administrators.
4. Invite the 6 teammates with write access (not admin).
5. Send the team: the clone command, `npm install`, `npm run onboard`, and the sentence 'read RULES.md and run npm run sync before every session'.

## Done when
- A test PR from another account that touches an out-of-zone file cannot be merged without the zone owner's approval.
- A PR that is behind dev cannot be merged until updated.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

---

# READY PROMPT — Foundation task: Database (Firebase Realtime Database) + environments

> Owner: **Wadea**. Read RULES.md first.

**Why:** ALL data lives in Firebase Realtime Database under data/<collection>/<id> (the repositories already read and write it). You put the public config in src/environments/environment.ts (a frozen file, so only you edit it), fill the database with the sample collections and publish database.rules.json. Eyad creates the login side of the Firebase project; if you already created the project and database, share it with him.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
ALL data lives in Firebase Realtime Database under data/<collection>/<id> (the repositories already read and write it). You put the public config in src/environments/environment.ts (a frozen file, so only you edit it), fill the database with the sample collections and publish database.rules.json. Eyad creates the login side of the Firebase project; if you already created the project and database, share it with him.

## Minimum result (what counts as "done enough")
The database holds the sample collections and environment.ts holds the Firebase config; one repository call returns data in the running app.

## How to test it
- npm start shows categories from the database.
- You can open the Firebase project in the console (you are Owner).
- environment.ts has projectId and databaseURL that are not REPLACE_ME.

## Connects with
- Needs Eyad's Firebase config (his auth-foundation task, guide docs/FIREBASE-SETUP.md)
- Unblocks every data page
- emailApiUrl placeholder is for Alaa's smtp-email

## Steps
1. Fill the database with the 28 sample collections of mock-data/: `npm run seed -- <databaseURL>` (see mock-data/README.md). The database must be empty and its rules open for this one step.
2. Publish database.rules.json (Firebase console -> Realtime Database -> Rules). From then on only the catalog is public to read and every write needs a logged-in user, so publish it once login works.
3. Put the databaseURL, projectId and authDomain in src/environments/environment.ts. Never commit AI keys.
4. Eyad creates the Firebase project (his auth-foundation task, guide docs/FIREBASE-SETUP.md) and adds your Google account as Owner. When he sends you the config (apiKey, authDomain, projectId, appId, databaseURL), paste it into environment.ts and put the project id in .firebaserc. Check you can open the project in the Firebase console.
5. Run `npm start` and check that a repository call works (e.g. CategoriesRepository.list()) and that the console shows no Firebase error.
6. Decide the Firebase plan with Eyad: Spark (free) is enough for login and passkeys stored by the browser (mode A); a server-verified passkey login and the SMTP function (Alaa) need Blaze.
7. Tell everyone that the data exists, and tell Alaa the email URL placeholder in environment.ts is hers to fill (smtp-email task).

## Done when
- `npm start` shows data from the database in at least one page.
- Eyad's Firebase config (with databaseURL) is in environment.ts and nothing secret is committed.
- You are Owner of the Firebase project.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

---

# READY PROMPT — Foundation task: AI foundation (the base every AI feature uses)

> Owner: **Wadea**. Read RULES.md first.

**Why:** You build this FIRST so that Alaa, Eyad and you can build AI features without waiting and without conflicts. STATUS: the mock-first foundation is built (gateway pipeline, runJson, catalog search, image helper, rate limit, logging, UI widgets, how-to guide). The real provider is connected too: NVIDIA (model nvidia/nemotron-3.5-super-vl-120b-a12b) through the /api/ai proxy; the key lives only in the local .env file.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
You build this FIRST so that Alaa, Eyad and you can build AI features without waiting and without conflicts. STATUS: the mock-first foundation is built (gateway pipeline, runJson, catalog search, image helper, rate limit, logging, UI widgets, how-to guide). The real provider is connected too: NVIDIA (model nvidia/nemotron-3.5-super-vl-120b-a12b) through the /api/ai proxy; the key lives only in the local .env file.

## Minimum result (what counts as "done enough")
An example AI page works end to end with MockAiProvider and the how-to guide exists.

## How to test it
- Call the gateway 11 times in a minute: the rate limit message appears.
- Unknown ids returned by a provider are dropped.
- No key in the bundle (search the dist folder).

## Connects with
- Used by all 21 AI features (Wadea, Alaa, Eyad)
- aiRuns written only by the gateway

## Steps
1. Keep the contract in src/app/core/ai/ai.contract.ts stable: AiRequest { feature, system?, prompt?, images?, params?, history?, mockData? } and AiResponse { text?, data, suggestedItems[] (real catalog ids), model, usage? }. Additive changes only. (Already done.)
2. MockAiProvider (exists): make it return believable fixed answers per `feature` so every AI page can be built and demoed with no key.
3. Real provider (DONE for development): NvidiaAiProvider in core/ai/nvidia-ai.provider.ts calls /api/ai; proxy.conf.mjs (used by npm start) adds NVIDIA_API_KEY from the local .env and forwards to NVIDIA. environment.aiProvider switches between 'nvidia' and 'mock'. STILL OPEN for the real site: a server function (Firebase Cloud Function, Blaze plan, Alaa's functions/) must do the proxy job at /api/ai, because a key in client code is public. AI keys must NEVER be in client code.
4. Prompts live with their feature: every AI feature keeps its own prompt + JSON shape in its own folder (`<slug>.prompt.ts`) and passes it to the gateway. You provide the `AiPrompt<TInput, TOutput>` type and an example in the guide. This is what keeps AI work conflict-free: nobody edits a shared prompt file.
5. Structured output helper: `gateway.runJson<T>(feature, input, schema)` that validates the model's JSON and retries once.
6. Image input helper: accepts File/Blob -> resized base64 (max 1024 px) so features just pass images.
7. Catalog search tool: `catalogSearch(query, kinds)` that queries the repositories so AI answers contain REAL ids of products/services/venues; the gateway drops any id that does not exist.
8. Guards: per-user rate limit (e.g. 10 calls/minute), max prompt size, timeout, friendly error messages.
9. Logging: every call is saved to `aiRuns` (feature, userId, durationMs, ok, tokens) — only the gateway writes this collection.
10. Shared UI in core/ai/ui: chat box, loading state, result card with action buttons (Add to cart, Add to requirements, Book) that call repositories.
11. Write core/ai/HOW-TO-BUILD-AN-AI-FEATURE.md: a 1-page recipe (inject AiGateway, build the input form, call runJson, show the result card, handle errors, add the slot tag users click) with a copy-paste example page.
12. Tell Eyad and Alaa the moment the mock provider + guide are ready (they can start immediately, before the real provider).

## Done when
- An example AI page works end to end with MockAiProvider.
- Switching between the real provider and the mock is one value (aiProvider in environment.ts).
- No AI key exists in the repository or the built bundle.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

---

# READY PROMPT — Foundation task: Shared UI kit (first version built — review and extend)

> Owner: **Wadea**. Read RULES.md first.

**Why:** Small reusable components so every page looks the same and juniors do not rebuild them. A first version is already in src/app/shared/ui (page header, data-state with loading/empty/error, confirm dialog, status badge, rating stars, pagination, data table, form field) with tests and src/app/shared/README.md. Your job now: review it in the browser, extend it when 3+ features ask for the same thing, and keep it simple.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Small reusable components so every page looks the same and juniors do not rebuild them. A first version is already in src/app/shared/ui (page header, data-state with loading/empty/error, confirm dialog, status badge, rating stars, pagination, data table, form field) with tests and src/app/shared/README.md. Your job now: review it in the browser, extend it when 3+ features ask for the same thing, and keep it simple.

## Minimum result (what counts as "done enough")
The listed components exist in src/app/shared/ui with a usage example each in the README and passing tests (already true for the first version).

## How to test it
- Run npm test: the ui.spec.ts tests pass.
- Render <app-data-state> with loading, error, empty and data in a throwaway page and see all four.
- Switch the browser to dark mode and to dir=rtl: nothing overlaps or turns unreadable.

## Connects with
- Used by every page owner through `@shared/ui` (their prompts say so)
- form-field reads the validators from @core/validation (yours)
- <app-ai-slot> lives next to it in src/app/shared/ai-slot

## Steps
1. Read src/app/shared/README.md and the components in src/app/shared/ui/ (all standalone, signals, design tokens only).
2. Put the kit on a throwaway page (or a unit test) and look at every component in light mode, dark mode and RTL (dir=rtl); fix spacing or colours with the design tokens.
3. Check the form-field message against every validator in @core/validation (futureDate, dateRange, quantity, phone) and add a message for any new validator you create.
4. When a teammate sends a request file asking for a shared component (or three features need the same piece), add it to src/app/shared/ui, export it from index.ts, document it in the README table and add a test.
5. Tell the team once the kit is merged: `import { DataStateComponent, ... } from '@shared/ui'`.

## Done when
- Every component has a usage line in src/app/shared/README.md and a test in ui.spec.ts.
- A page can show loading, error and empty states with one tag (<app-data-state>).
- The kit looks right in light, dark and RTL.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

---

# READY PROMPT — Foundation task: Email (SMTP) service

> Owner: **Alaa**. Read RULES.md first.

**Why:** The platform must send real emails (welcome, account approved or rejected, order and rental confirmations, booking updates, quote received, contact replies). A browser app can never hold SMTP credentials, so sending happens in a small server function and the app only calls EmailService.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The platform must send real emails (welcome, account approved or rejected, order and rental confirmations, booking updates, quote received, contact replies). A browser app can never hold SMTP credentials, so sending happens in a small server function and the app only calls EmailService.

## Minimum result (what counts as "done enough")
EmailService.send delivers a real 'welcome' email through the server function; no secret in the client.

## How to test it
- Send each template to a test inbox and check wording in EN and AR.
- Call the function without a token: 401.
- Search the Angular bundle and repo for the SMTP password: not found.

## Connects with
- Called by Eyad's Register, Alaa's approval page, Wadea's checkout/rentals/notifications, Sara Aldoulat's bookings/RFQ, Taimaa's contact form
- environment.emailApiUrl (Wadea)
- Needs the Firebase project from project-setup

## Steps
1. Decision to confirm with Wadea first: where the server function runs. Recommended: a Firebase Cloud Function (same Firebase project as login). Outbound SMTP from Cloud Functions needs the paid Blaze plan; if the team cannot pay, use a small free-tier host or an email API provider instead and keep the same EmailService contract. Check the current pricing and provider terms before choosing.
2. Create the `functions/` folder (your zone): its own package.json, TypeScript, `nodemailer`, and one HTTPS function `sendEmail`. The SMTP host, port, user and password are server SECRETS (functions secrets / environment config), never in the repo, never in src/environments.
3. The function accepts { to, template, data } only from logged-in users: the app sends the Firebase ID token in the Authorization header and the function verifies it (firebase-admin). Reject unknown templates, invalid addresses, and apply a rate limit per user (e.g. 20 emails per hour).
4. Templates (plain HTML + text, EN and AR): welcome, account-approved, account-rejected, order-confirmation, rental-update, booking-update, quote-received, contact-reply. Keep them in functions/src/templates/ with {{placeholders}} filled from `data`.
5. Client side: replace the mock in src/app/core/email/email.service.ts with a POST to environment.emailApiUrl (Wadea fills the URL in environment.ts through a request file). Keep the `send({ to, template, data })` signature stable: other people already call it.
6. Tell the team who should call it: Eyad's Register page ('welcome'), your admin approval page ('account-approved' / 'account-rejected'), Wadea's checkout and rentals ('order-confirmation', 'rental-update') and notifications module, Sara Aldoulat's bookings and RFQ ('booking-update', 'quote-received'), Taimaa's contact form ('contact-reply'). Write core/email/README.md with 5 usage lines. They call EmailService; they never build emails themselves.
7. Test with a real SMTP account (a personal mailbox or a test inbox service) and put the setup steps in functions/README.md.

## Done when
- Calling EmailService.send from the running app delivers a real email with the right template.
- No SMTP password or API key exists in the Angular code, the repository or the browser network tab.
- An unauthenticated request to the function is rejected.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

---

# READY PROMPT — Foundation task: Security review of the whole app

> Owner: **Alaa**. Read RULES.md first.

**Why:** A checklist you run before every release. Browser role checks are UX only; remember the database has no server rules.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
A checklist you run before every release. Browser role checks are UX only; remember the database has no server rules.

## Minimum result (what counts as "done enough")
A written checklist with findings, each assigned to an owner through a request file.

## How to test it
- Search the repo for 'apiKey', 'secret', 'password' strings and review every hit.
- Try opening each protected URL while logged out.

## Connects with
- Findings go to Eyad (auth), Wadea (config/AI), page owners

## Steps
1. Search the repo for secrets (keys, tokens): none may be committed; AI keys must not reach the browser.
2. Check that no page writes `role`, `status` or `companyId` of users except the auth pages (Eyad) and the admin approval pages (yours).
3. Check every route in team/pages.json against its `access` value and Eyad's guards (core/auth/guards.ts); send Eyad a request file for anything unprotected.
4. Check that forms validate inputs and that nothing renders user text with innerHTML.
5. Check that payments stay mock and that no card data is collected.
6. Write the findings in docs/security-checklist.md via a request file to Wadea (docs/ is his zone) and send fix requests to the owners.

## Done when
- Checklist reviewed and every finding has an owner and a request file.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

---

# READY PROMPT — Foundation task: Authentication foundation (Firebase project, session, guards, fingerprint / Face ID)

> Owner: **Eyad**. Read RULES.md first.

**Why:** Everything that tells the app who the user is, starting with creating the Firebase project. Firebase Authentication proves the login; Firebase Realtime Database stores ONLY the fingerprint / Face ID passkeys; every other fact about the user (role, status, company) comes from the database. Other people only READ the result through AuthService.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Everything that tells the app who the user is, starting with creating the Firebase project. Firebase Authentication proves the login; Firebase Realtime Database stores ONLY the fingerprint / Face ID passkeys; every other fact about the user (role, status, company) comes from the database. Other people only READ the result through AuthService.

## Minimum result (what counts as "done enough")
The Firebase project exists with published rules and Wadea has the config; then register, login, logout, reset password and Google work, roles and the pending-approval block work, and the fingerprint / Face ID button saves a passkey in Realtime Database and unlocks the session where supported.

## How to test it
- Firebase console shows Email and Google enabled and the Realtime Database rules published; the Rules playground blocks another uid and passkeyChallenges.
- Create a company account: it is pending and /seller is blocked.
- Change its status to active in the database: /seller opens.
- Open /admin as a customer: redirected.
- Log in with fingerprint / Face ID on a supported device.
- After enabling fingerprint / Face ID, Firebase console > Realtime Database > Data shows passkeys/<your uid>/<credentialId>.

## Connects with
- The `users` record (by uid) — all profile data stays there
- Firebase Realtime Database `passkeys/<uid>` (through Wadea's @core/firebase) — only passkeys, nothing else
- AuthService is read by every page
- Guards are used in the frozen app.routes.ts (Wadea)
- Alaa's admin approval pages change `status`; Alaa's EmailService sends 'welcome'
- Wadea pastes your Firebase config into environment.ts (frozen file) and must be Owner of the project

## Steps
1. CREATE THE FIREBASE PROJECT yourself, following docs/FIREBASE-SETUP.md: add the web app, enable Email/Password and Google sign-in, create the Realtime Database in locked mode, and publish the rules from database.rules.json (paste them in Realtime Database > Rules, or `npx firebase-tools deploy --only database`; check with the Rules playground). Then add Wadea's Google account as Owner of the project (Project settings > Users and permissions) and send Wadea the config values (apiKey, authDomain, projectId, appId, databaseURL) in a message: he pastes them into src/environments/environment.ts, because that file is frozen (Wadea only). Do NOT put them in any other file and never send a service-account key.
2. Use Wadea's `@core/firebase` (FirebaseService for auth and database, RealtimeDbService, databasePaths, PasskeyRecord) instead of calling initializeApp yourself: switch AuthService to FirebaseService.auth. Until Wadea has pasted your config into environment.ts, code against the placeholders there.
3. Implement Firebase Auth in src/app/core/auth/auth.service.ts: email+password sign-up and sign-in, Google sign-in, sign-out, password reset email, and an email verification step if time allows. Passwords never touch the database.
4. Profile link: after every login load the `users` record whose `uid` equals the Firebase uid (UsersRepository.list({ uid })). If none exists (first login) create it: role from the register form (customer / company / provider), status 'active' for customers and 'pending' for company/provider. NEVER let the client choose role 'admin' (admins are set directly in the database by Wadea).
5. Expose signals on AuthService and keep the names stable because everybody uses them: `profile()` (the the database user), `role()`, `isAuthenticated()`, `isActive()`, `whenReady()`.
6. Guards in guards.ts: authGuard (login required, returnUrl), roleGuard(...roles) (role + pending-approval redirect). Check that every page with access other than 'public' in team/pages.json is protected by app.routes.ts or its feature routes; if one is not, send Wadea a request file (app.routes.ts is frozen).
7. Fingerprint / Face ID = WebAuthn passkeys (library @simplewebauthn/browser): the browser asks the device (Touch ID, Face ID, Windows Hello, Android fingerprint) to verify the user. STORAGE: every registered credential is a PasskeyRecord saved with RealtimeDbService at databasePaths.passkey(uid, credentialId) (rules in database.rules.json: a user can only read/write their own uid). Also set biometric.passkeyEnabled on the the database `users` record so pages can show the state. DECISION to confirm with Wadea first: (A, recommended first) after a normal login the user can press 'Enable fingerprint / Face ID'; we save the passkey record and later the device biometric unlocks the saved Firebase session (a convenience gate, no password typing). (B) a fully server-verified passkey login needs a Cloud Function (Blaze plan, Alaa's functions/ folder, @simplewebauthn/server) that checks the signature, stores the challenge in passkeyChallenges and returns a Firebase custom token; then the passkeys .write rule becomes false. Implement A first, document B in core/auth/README.md. Browsers only allow WebAuthn on https or localhost; hide the button when PublicKeyCredential is not available.
8. CAMERA FACE UNLOCK (approved by Wadea, 2026-12-08, as a CONVENIENCE ONLY). Library: `@vladmandic/human` (already installed, import { Human } from '@vladmandic/human'; never install another face library). The models are served by the app at /models/human/ (blazeface, facemesh, faceres, antispoof, liveness): set modelBasePath: '/models/human/' and enable only face detector, mesh, description (embedding), antispoof and liveness; the rest off. RULES: (1) it is an APP LOCK for a session that already exists on THIS device: the user must first log in normally (password, Google or passkey), then press 'Enable face unlock' (needs a camera and an explicit consent text). A face match only lets the already saved Firebase session through; it NEVER signs anybody in on its own, never creates a session, never replaces the password or the passkey. (2) STORAGE: the face template (the embedding numbers from Human, never a photo or video) is saved ONLY on the device (IndexedDB or localStorage under a key that contains the uid). NEVER write it to the database, never send it anywhere, never log it. Offer 'Remove face unlock', and delete it on sign-out of that account and when the user turns it off; set biometric.faceEnabled on the user record for the UI only. (3) MATCHING: compare with human.match.similarity() and a named constant FACE_MATCH_THRESHOLD (start at 0.6, document it); require human antispoof and liveness to pass on the SAME frame, a face of exactly one person, and give up after 3 tries (then ask for the password/passkey). Stop the camera tracks right after every scan. (4) Hide the button when navigator.mediaDevices?.getUserMedia is missing or the camera permission is denied; show a clear message. (5) Honest wording in the README and the UI: 'face unlock is a convenience on this device, passkeys are the secure option'. (6) The library is about 2 MB: load it ONLY when the user presses the face button, with a dynamic `await import('@vladmandic/human')`, never at the top of a file, so the main bundle stays small. In tests use `vi.mock('@vladmandic/human', ...)` with a fake class: the real Node build needs a native TensorFlow package and cannot run in tests. (7) Everything lives in src/app/core/auth/ (a small face-unlock.service.ts and its spec; tests mock Human) and the login page button; do not edit package.json, angular.json or any file outside your zone; ask Wadea with a request file if something is missing.
9. Write core/auth/README.md (10-15 lines): how to read the current user, what never to do in a page (no role logic, no writing users), how to request a guard.
10. Tell Alaa (admin approval pages and EmailService 'welcome' / 'account-approved' emails) and Wadea (the shared guards used in app.routes.ts) when AuthService is usable.

## Done when
- A customer can register, log in, log out, reset the password and log in with Google.
- A company or provider account is created as 'pending' and is blocked from /seller until an admin approves it.
- Opening /seller or /admin without the right role redirects away.
- The fingerprint / Face ID button works on a device that supports it and hides itself when the browser does not.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

---

