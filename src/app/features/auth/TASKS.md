# TASKS — Login & register

**Owner: Eyad** (`eyad`) · pages #36, #37

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #36: Login

> Copy everything below into your AI assistant. Owner: **Eyad**. Read RULES.md first.

**Task:** build the page "Login".
**File:** `src/app/features/auth/pages/login/login.page.ts` (plus components in `src/app/features/auth/components/` and services in `src/app/features/auth/services/`).
**URL:** `/auth/login` — already routed in `src/app/features/auth/auth.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Email/password, Google, fingerprint (WebAuthn), optional face login.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Let people sign in with email and password, Google, or fingerprint / Face ID. This is page #36 "Login" of the brief (Email/password, Google, fingerprint (WebAuthn), optional face login.). It lives at /auth/login, is for everybody, works with the data users, and is built by Eyad.

## Minimum result (what counts as "done enough")
Email/password and Google login with clear errors, plus the fingerprint / Face ID button when supported.

## How to test it
- Wrong password: one generic message.
- Pending company: 'waiting for approval' message.
- Login with ?returnUrl=/events: you land there.
- On a browser without WebAuthn the biometric button is hidden.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Uses AuthService (yours) and the the database `users` record
- Redirects by role to /, /seller or /admin
- Every protected page sends users here with returnUrl

## Goal
Let people sign in with email and password, Google, or fingerprint / Face ID.

## What to build
1. Reactive form: email (email validator) + password (required, min 8), 'Forgot password?' link (calls AuthService.resetPassword), Google button, and a 'Use fingerprint / Face ID' button that is shown ONLY when AuthService.passkeySupported() is true.
2. Call only AuthService methods (you wrote them in the auth-foundation task). After success go to the returnUrl query parameter, otherwise to the role home: customer -> /, company/provider -> /seller, admin -> /admin.
3. Show clear messages for: wrong email or password, account pending approval ('An admin has to approve your company first'), account suspended, network error.
4. Disable the buttons while a request is running; never show raw Firebase error codes.

## Data you use
- `users` → `private repo = inject(UsersRepository);`  from `@data/repositories/users.repository`; type `User` from `@data/models/user.model` (owner: Eyad; shape: `team/entities/users.json`)

## Rules specific to this page
- The page never stores passwords or tokens.
- Never reveal whether an email exists (use one generic 'wrong email or password' message).

## AI part
This page has no AI part. Do not add one.

## Standard requirements (every page)
- Standalone component, `inject()`, `@if` / `@for`, signals for state; no `any`; one class per file.
- Get data ONLY through the repositories listed above (never HttpClient, never a database URL). All data (including users) lives in Firebase Realtime Database under `data/<collection>`; the repositories hide that. An empty list is not stored, so read list fields with `?? []`.
- Every screen has a loading state, an empty state and an error state: wrap your content in `<app-data-state [loading] [error] [empty] (retry)>` from the shared UI kit (`@shared/ui`, see `src/app/shared/README.md`).
- Use the rest of the shared UI kit instead of rebuilding it: `app-page-header`, `app-confirm-dialog` (before every delete/cancel), `app-status-badge`, `app-rating-stars`, `app-pagination` + `pageSlice()`, `app-data-table`, `app-form-field`. Build page-specific pieces (product card, calendar…) in your own `components/` folder.
- Every form is a typed reactive form with validation on EVERYTHING (required, lengths, email/phone, dates not in the past, quantity ≥ 1 and ≤ available); reuse validators from `@core/validation` and show the messages with `<app-form-field>`.
- Responsive and accessible (labels on inputs, buttons are real buttons); use logical CSS properties (`margin-inline-start`) so RTL works; styles live in the component; use the design tokens.
- Ask before destructive actions (delete / cancel) with a confirm step.
- Use ONLY the libraries that are already installed (list and purpose in RULES §7.2: firebase, @simplewebauthn/browser, qrcode, @zxing/browser, chart.js, signature_pad, jspdf). Never `npm install` anything; ask Wadea with a request file.
- SIMPLE, CLEAR CODE (RULES §7.1): a beginner must understand it in one read. No advanced tricks (no complex RxJS chains, deep generics, clever one-liners, nested ternaries); small functions that do one thing; clear full-word names (`selectedProduct`, `isLoading`, `loadOrders()`, never `x`/`tmp`/`res`); early `return` instead of deep nesting; named constants instead of magic numbers; short comments that explain WHY; no commented-out code. When unsure, pick the simpler version.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- Never call a model/LLM or hold an AI key outside the AiGateway (`@core/ai`).
- Never commit or push to main or dev, never `--no-verify`.

## Done when
- The page works at its URL with real data (or the the database sample), all three states and all validations behave.
- The "Minimum result" above is met and every line of "How to test it" passes.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

---

# READY PROMPT — Page #37: Register

> Copy everything below into your AI assistant. Owner: **Eyad**. Read RULES.md first.

**Task:** build the page "Register".
**File:** `src/app/features/auth/pages/register/register.page.ts` (plus components in `src/app/features/auth/components/` and services in `src/app/features/auth/services/`).
**URL:** `/auth/register` — already routed in `src/app/features/auth/auth.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Customer / company / provider sign-up. Company & provider need admin approval.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Sign-up for customers, companies and providers. This is page #37 "Register" of the brief (Customer / company / provider sign-up. Company & provider need admin approval.). It lives at /auth/register, is for everybody, works with the data users, companies, and is built by Eyad.

## Minimum result (what counts as "done enough")
3-step sign-up creating the Firebase account, the users record and (company/provider) a pending company.

## How to test it
- Mismatched passwords or bad phone: blocked.
- Customer: lands logged in; company: record status 'pending' in the database and access to /seller denied.
- Role 'admin' cannot be sent.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Writes users + companies (shapes: users yours, companies Taimaa)
- Sends 'welcome' through EmailService (Alaa) when ready
- Pending companies are approved in #53 (Alaa)

## Goal
Sign-up for customers, companies and providers.

## What to build
1. Step 1: choose the account type (customer / company / provider). Step 2: common fields (full name, email, phone with the phone validator, password with a strength hint, confirm password must match). Step 3 for company/provider only: company name, city, description, logo URL.
2. On submit call AuthService.register(...). It creates the Firebase account, the the database `users` record and (for company/provider) the `companies` record with status 'pending'.
3. Success screen: customers go straight in; companies/providers see 'Thanks! An admin will review your account' and are signed out until approved.
4. Offer 'Enable fingerprint / Face ID' after the first successful login (not during sign-up).

## Data you use
- `users` → `private repo = inject(UsersRepository);`  from `@data/repositories/users.repository`; type `User` from `@data/models/user.model` (owner: Eyad; shape: `team/entities/users.json`)
- `companies` → `private repo = inject(CompaniesRepository);`  from `@data/repositories/companies.repository`; type `Company` from `@data/models/company.model` (owner: Taimaa; shape: `team/entities/companies.json`)

## Rules specific to this page
- Strong validation on every field. The role 'admin' can never be chosen.
- Never write the password anywhere except through Firebase.

## AI part
This page has no AI part. Do not add one.

## Standard requirements (every page)
- Standalone component, `inject()`, `@if` / `@for`, signals for state; no `any`; one class per file.
- Get data ONLY through the repositories listed above (never HttpClient, never a database URL). All data (including users) lives in Firebase Realtime Database under `data/<collection>`; the repositories hide that. An empty list is not stored, so read list fields with `?? []`.
- Every screen has a loading state, an empty state and an error state: wrap your content in `<app-data-state [loading] [error] [empty] (retry)>` from the shared UI kit (`@shared/ui`, see `src/app/shared/README.md`).
- Use the rest of the shared UI kit instead of rebuilding it: `app-page-header`, `app-confirm-dialog` (before every delete/cancel), `app-status-badge`, `app-rating-stars`, `app-pagination` + `pageSlice()`, `app-data-table`, `app-form-field`. Build page-specific pieces (product card, calendar…) in your own `components/` folder.
- Every form is a typed reactive form with validation on EVERYTHING (required, lengths, email/phone, dates not in the past, quantity ≥ 1 and ≤ available); reuse validators from `@core/validation` and show the messages with `<app-form-field>`.
- Responsive and accessible (labels on inputs, buttons are real buttons); use logical CSS properties (`margin-inline-start`) so RTL works; styles live in the component; use the design tokens.
- Ask before destructive actions (delete / cancel) with a confirm step.
- Use ONLY the libraries that are already installed (list and purpose in RULES §7.2: firebase, @simplewebauthn/browser, qrcode, @zxing/browser, chart.js, signature_pad, jspdf). Never `npm install` anything; ask Wadea with a request file.
- SIMPLE, CLEAR CODE (RULES §7.1): a beginner must understand it in one read. No advanced tricks (no complex RxJS chains, deep generics, clever one-liners, nested ternaries); small functions that do one thing; clear full-word names (`selectedProduct`, `isLoading`, `loadOrders()`, never `x`/`tmp`/`res`); early `return` instead of deep nesting; named constants instead of magic numbers; short comments that explain WHY; no commented-out code. When unsure, pick the simpler version.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- Never call a model/LLM or hold an AI key outside the AiGateway (`@core/ai`).
- Never commit or push to main or dev, never `--no-verify`.

## Done when
- The page works at its URL with real data (or the the database sample), all three states and all validations behave.
- The "Minimum result" above is met and every line of "How to test it" passes.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.
