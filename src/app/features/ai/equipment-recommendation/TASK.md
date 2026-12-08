# READY PROMPT — AI feature #3: AI Equipment Recommendation

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build "AI Equipment Recommendation".
**Folder:** `src/app/features/ai/equipment-recommendation/` (page: `equipment-recommendation.page.ts`, routes: `equipment-recommendation.routes.ts`; add components/services inside this folder).
**URL:** `/ai/equipment-recommendation` — already routed (frozen app.routes.ts).
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** 'Equip a conference for 150 people' -> equipment list -> real products, companies, prices, buy/rent.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
An equipment list matched to real products, companies and prices (buy or rent). This is AI feature #3 "AI Equipment Recommendation" ('Equip a conference for 150 people' -> equipment list -> real products, companies, prices, buy/rent.). It lives at /ai/equipment-recommendation, works with the data products, aiRuns, and is built by Taimaa.

## Minimum result (what counts as "done enough")
One sentence in, list of real products with company, price and availability out.

## How to test it
- 'Equip a conference for 150 people' returns real ids.
- Opening with ?event=<id> adds to that event's requirements.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Slots on #6, #16, #29
- Add to cart #30 / requirements #29

## Inputs
- A sentence like 'Equip a conference for 150 people'

## Output
An equipment list matched to real products, companies and prices (buy or rent).

## What to build
1. One text box + examples chips. Gateway returns {items:[{query, quantity, why}]}; catalog tool maps to real products.
2. Cards with company, price, rent/day, availability for chosen dates; total.
3. Add to cart / event requirements buttons; accept ?event=<id> to preselect an event.

## Actions the user can take
- Add to cart
- Add to requirements

## Data you use
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `aiRuns` → `private repo = inject(AiRunsRepository);`  from `@data/repositories/ai-runs.repository`; type `AiRun` from `@data/models/ai-run.model` (owner: Wadea; shape: `team/entities/aiRuns.json`)

## Rules specific to this feature
- Public page: do not require login to see results; require login only to add.

## How AI works here (read this)
- Use ONLY `AiGateway` from `@core/ai` (built by Wadea). Read `src/app/core/ai/HOW-TO-BUILD-AN-AI-FEATURE.md` first. Code against `MockAiProvider`; the real provider is swapped in one line later, so your page must not care.
- Your prompt text and the expected JSON shape live in YOUR folder (`src/app/features/ai/equipment-recommendation/equipment-recommendation.prompt.ts`) and are passed to the gateway. Ask for structured JSON and validate it.
- Any product/service/venue the AI mentions must be a REAL id from the catalog (use the gateway's catalog search). Money, dates, quantities and availability are computed in code, never by the model.
- The user always confirms before anything is saved, bought or published. Show an "AI suggestion — check before you rely on it" note.
- Never put keys in the code. Never write the `aiRuns` collection (only the gateway does).
- Pages of other people link here with `<app-ai-slot feature="equipment-recommendation">`: keep the URL and the query parameters (`?event=<id>`, `?product=<id>`) working.
- Need a change in the foundation (core/ai)? Send Wadea a request file; never edit it.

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
- AI ONLY inside your own AI feature folders (`src/app/features/ai/<slug>/`, listed in your task list) and ONLY through `AiGateway` from `@core/ai`. In every normal page use the `<app-ai-slot>` tag and nothing else: no prompts, no model calls, no `core/ai` imports and no AI keys in pages.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
- Never commit or push to main or dev, never `--no-verify`.

## Done when
- The feature works end to end with MockAiProvider, with loading / empty / error states and validated forms.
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
