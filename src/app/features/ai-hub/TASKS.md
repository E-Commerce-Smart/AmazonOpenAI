# TASKS — AI tools hub (all AI features in one place)

**Owner: Wadea** (`wadea`) · pages #67

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #67: AI Tools

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "AI Tools".
**File:** `src/app/features/ai-hub/pages/ai-tools/ai-tools.page.ts` (plus components in `src/app/features/ai-hub/components/` and services in `src/app/features/ai-hub/services/`).
**URL:** `/ai` — already routed in `src/app/features/ai-hub/ai-hub.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** One page that lists every AI feature of the platform by purpose, with who can use it, and opens it. Guests can browse; each tool asks for a login or a company account where it needs one.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
One page where a customer or a company finds every AI feature of the platform, grouped by what they want to do, and opens it. It is the normal way into the AI tools (the header has a link to it). This is page #67 "AI Tools" of the brief (One page that lists every AI feature of the platform by purpose, with who can use it, and opens it. Guests can browse; each tool asks for a login or a company account where it needs one.). It lives at /ai, is for everybody, works with the data , and is built by Wadea.

## Minimum result (what counts as "done enough")
A page at /ai that lists all 21 AI features in four groups with a short sentence, who can use each one, and an Open button.

## How to test it
- Open /ai as a guest: all cards show, the tools that need a login say "Log in to use it", the company tools say "For companies and providers".
- Log in as a customer: the customer tools say nothing special, the company tools still show the company note.
- Log in as a company: the company tools open, for example /ai/seller-assistant.
- Press Open on a tool as a guest that needs a login: the login page opens, and after the login you land on the tool.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Header: the "AI tools" link
- Opens /ai/<slug> of every AI feature (owners are in RULES section 15)

## Goal
One page where a customer or a company finds every AI feature of the platform, grouped by what they want to do, and opens it. It is the normal way into the AI tools (the header has a link to it).

## What to build
1. A list of the 21 AI features in four groups (plan an event, find and compare, get help, for companies), each card with a short title, one sentence, who can use it (anyone, signed-in customers, companies and providers) and an Open button to /ai/<slug>.
2. The list lives in ai-tools.data.ts (plain data) and the group and access rules in ai-tools.logic.ts (plain functions with unit tests).
3. Read the user with AuthService (isAuthenticated, role). A tool the user cannot use yet shows why ("Log in to use it" or "For companies and providers"). A guest still gets the Open link (the login page brings them back); a signed-in customer gets a disabled "Not for your account" on a company tool.

## Data you use


## Rules specific to this page
- No prompts, no model calls, no AiGateway: this page only links to the AI pages (RULES section 15).
- A new AI feature needs one new line in ai-tools.data.ts. A test checks that every route /ai/<slug> of the list exists in the list once.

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
