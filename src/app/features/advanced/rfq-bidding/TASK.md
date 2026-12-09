# READY PROMPT — Module #22: RFQ & Vendor Bidding System

> Copy everything below into your AI assistant. Owner: **Sara Aldoulat**. Read RULES.md first.

**Task:** build "RFQ & Vendor Bidding System".
**Folder:** `src/app/features/advanced/rfq-bidding/` (page: `rfq-bidding.page.ts`, routes: `rfq-bidding.routes.ts`; add components/services inside this folder).
**URL:** `/modules/rfq-bidding` — already routed (frozen app.routes.ts).
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** Customer sends an RFQ to many suppliers, suppliers bid, customer compares/negotiates/selects.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
A customer can send one request to many suppliers, compare the bids side by side and accept one. This is module #22 "RFQ & Vendor Bidding System" (Customer sends an RFQ to many suppliers, suppliers bid, customer compares/negotiates/selects.). It lives at /modules/rfq-bidding, works with the data rfqs, quotes, companies, notifications, and is built by Sara Aldoulat.

## Minimum result (what counts as "done enough")
Create RFQ, supplier submits quote, customer compares and accepts one (status changes everywhere).

## How to test it
- Accept one quote: others become rejected and the RFQ 'awarded'.
- Supplier only sees RFQs addressed to their company.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Writes rfqs, quotes (yours), notifications (Wadea)
- Slot -> /ai/quote-analyzer (Alaa)
- Sends 'quote-received' with EmailService when available

## Inputs
- Customer: title, event date, items needed, budget, deadline, chosen suppliers
- Supplier: price, notes, delivery time for a bid

## Output
A customer can send one request to many suppliers, compare the bids side by side and accept one.

## What to build
1. Three screens inside features/advanced/rfq-bidding (use child routes in your rfq-bidding.routes.ts): 1) New RFQ form (RfqsRepository), 2) My RFQs list with bids count, 3) RFQ details with a comparison table of `quotes` (price, delivery, notes, supplier rating) and buttons Accept / Reject / Ask a question.
2. Supplier view (users with role company/provider): list of RFQs addressed to their company and a form to submit a quote (QuotesRepository.create).
3. Accepting a quote sets quote.status='accepted', other quotes 'rejected', rfq.status='awarded'. Create a notification record (NotificationsRepository.create) for the supplier.
4. Statuses: rfq open/awarded/closed, quote submitted/accepted/rejected.
5. Email (optional, only if `EmailService` from `@core/email/email.service` exists in your copy): after the action succeeds call `this.email.send({ to, template: 'quote-received', data: {...} })` and do NOT block the page on it; if it fails just log it. You never write email text or SMTP code (Alaa's job).

## Actions the user can take
- Create RFQ
- Submit quote
- Compare quotes
- Accept quote

## Data you use
- `rfqs` → `private repo = inject(RfqsRepository);`  from `@data/repositories/rfqs.repository`; type `Rfq` from `@data/models/rfq.model` (owner: Sara Aldoulat; shape: `team/entities/rfqs.json`)
- `quotes` → `private repo = inject(QuotesRepository);`  from `@data/repositories/quotes.repository`; type `Quote` from `@data/models/quote.model` (owner: Sara Aldoulat; shape: `team/entities/quotes.json`)
- `companies` → `private repo = inject(CompaniesRepository);`  from `@data/repositories/companies.repository`; type `Company` from `@data/models/company.model` (owner: Taimaa; shape: `team/entities/companies.json`)
- `notifications` → `private repo = inject(NotificationsRepository);`  from `@data/repositories/notifications.repository`; type `AppNotification` from `@data/models/app-notification.model` (owner: Wadea; shape: `team/entities/notifications.json`)

## Rules specific to this module
- Plain CRUD and comparisons only. The 'AI Quote Analyzer' is a separate module by Alaa: add an <app-ai-slot feature="quote-analyzer"> on the comparison screen, nothing more.

## Standard requirements
- Standalone component, `inject()`, `@if` / `@for`, signals for state; no `any`; one class per file.
- Get data ONLY through the repositories listed above (never HttpClient, never a database URL). All data (including users) lives in Firebase Realtime Database under `data/<collection>`; the repositories hide that. An empty list is not stored, so read list fields with `?? []`.
- Every screen has a loading state, an empty state and an error state: wrap your content in `<app-data-state [loading] [error] [empty] (retry)>` from the shared UI kit (`@shared/ui`, see `src/app/shared/README.md`).
- Use the rest of the shared UI kit instead of rebuilding it: `app-page-header`, `app-confirm-dialog` (before every delete/cancel), `app-status-badge`, `app-rating-stars`, `app-pagination` + `pageSlice()`, `app-data-table`, `app-form-field`. Build page-specific pieces (product card, calendar…) in your own `components/` folder.
- Every form is a typed reactive form with validation on EVERYTHING (required, lengths, email/phone, dates not in the past, quantity ≥ 1 and ≤ available); reuse validators from `@core/validation` and show the messages with `<app-form-field>`.
- Responsive and accessible (labels on inputs, buttons are real buttons); use logical CSS properties (`margin-inline-start`) so RTL works; styles live in the component; use the design tokens.
- Ask before destructive actions (delete / cancel) with a confirm step.
- Use ONLY the libraries that are already installed (list and purpose in RULES §7.2: firebase, @simplewebauthn/browser, qrcode, @zxing/browser, chart.js, signature_pad, jspdf). Never `npm install` anything; ask Wadea with a request file.
- SIMPLE, CLEAR CODE (RULES §7.1): a beginner must understand it in one read. No advanced tricks (no complex RxJS chains, deep generics, clever one-liners, nested ternaries); small functions that do one thing; clear full-word names (`selectedProduct`, `isLoading`, `loadOrders()`, never `x`/`tmp`/`res`); early `return` instead of deep nesting; named constants instead of magic numbers; short comments that explain WHY; no commented-out code. When unsure, pick the simpler version.
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
- Never commit or push to main or dev, never `--no-verify`.

## Done when
- The module works at its URL, with loading / empty / error states and validated forms.
- The "Minimum result" above is met and every line of "How to test it" passes.

## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a `*.spec.ts` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** `npm start`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** `npm run verify` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use `--no-verify`.
4. **Check for conflicts:** run `npm run sync` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run `npm run verify` once more after the rebase.
5. **Read your own diff** (`git diff`): no debug `console.log`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (`feat(<feature>): ...`) ON YOUR OWN BRANCH (`<you>/<feature>-<task>`, created with `npm run branch -- <feature>-<task>`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never `--no-verify`. Report what you built, what you tested, and anything left undone.

> GENERATED from team/modules.json + team/prompts. Do not edit.
