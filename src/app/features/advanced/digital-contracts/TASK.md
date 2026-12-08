# READY PROMPT — Module #24: Digital Contracts & Rental Deposits

> Copy everything below into your AI assistant. Owner: **Alaa**. Read RULES.md first.

**Task:** build "Digital Contracts & Rental Deposits".
**Folder:** `src/app/features/advanced/digital-contracts/` (page: `digital-contracts.page.ts`, routes: `digital-contracts.routes.ts`; add components/services inside this folder).
**URL:** `/modules/digital-contracts` — already routed (frozen app.routes.ts).
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** E-signatures, deposits, cancellation policy, condition reports before delivery and after return.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
A signed contract record with deposit status and condition reports before delivery and after return. This is module #24 "Digital Contracts & Rental Deposits" (E-signatures, deposits, cancellation policy, condition reports before delivery and after return.). It lives at /modules/digital-contracts, works with the data contracts, rentals, payments, and is built by Alaa.

## Minimum result (what counts as "done enough")
Contract page with terms, canvas signature by both sides, deposit status and condition checklists.

## How to test it
- Both signatures stored with timestamp and user id.
- Release deposit creates a payment record.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Shown on #15 Rental Order Details
- Uses rentals and payments (Wadea)

## Inputs
- A rental or booking that needs a contract
- Signature of both sides
- Deposit amount

## Output
A signed contract record with deposit status and condition reports before delivery and after return.

## What to build
1. Contract page /modules/digital-contracts/:id: terms text (generated from a template with the rental data), cancellation policy, deposit amount and status (held, released, partly kept).
2. E-signature: a canvas where the user draws a signature; store the PNG data URL + timestamp + user id in the contract (ContractsRepository). Both customer and company sign.
3. Condition report forms (before delivery / after return): checklist + notes + photo URLs.
4. Release or keep the deposit (company action) with a reason; create a payment record (mock).
5. List page of the user's contracts with status.

## Actions the user can take
- Sign
- Record condition
- Release deposit
- Keep deposit

## Data you use
- `contracts` → `private repo = inject(ContractsRepository);`  from `@data/repositories/contracts.repository`; type `Contract` from `@data/models/contract.model` (owner: Alaa; shape: `team/entities/contracts.json`)
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)
- `payments` → `private repo = inject(PaymentsRepository);`  from `@data/repositories/payments.repository`; type `Payment` from `@data/models/payment.model` (owner: Wadea; shape: `team/entities/payments.json`)

## Rules specific to this module
- Mock payments only.
- Plain CRUD, no AI (the quote analyzer is a separate module).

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

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- Never call a model/LLM or hold an AI key outside the AiGateway (`@core/ai`).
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
