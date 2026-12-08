# READY PROMPT — AI feature #2: AI Room Scanner

> Copy everything below into your AI assistant. Owner: **Eyad**. Read RULES.md first.

**Task:** build "AI Room Scanner".
**Folder:** `src/app/features/ai/room-scanner/` (page: `room-scanner.page.ts`, routes: `room-scanner.routes.ts`; add components/services inside this folder).
**URL:** `/ai/room-scanner` — already routed (frozen app.routes.ts).
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** Photo/video of the hall -> furniture/stage/screen/lighting placement, before/after preview, linked to products.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Placement suggestions for furniture, stage, screens and lighting, with a before/after preview and links to products. This is AI feature #2 "AI Room Scanner" (Photo/video of the hall -> furniture/stage/screen/lighting placement, before/after preview, linked to products.). It lives at /ai/room-scanner, works with the data products, aiRuns, and is built by Eyad.

## Minimum result (what counts as "done enough")
Upload photo(s), show numbered placement markers and mapped products (mock provider is enough).

## How to test it
- Upload a JPG: image is resized before sending.
- Unknown product query shows 'no match', never a made-up item.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- AiGateway image helper (Wadea)
- Products -> cart #30 / requirements #29

## Inputs
- Photo(s) of the hall

## Output
Placement suggestions for furniture, stage, screens and lighting, with a before/after preview and links to products.

## What to build
1. Upload 1-3 photos (image helper). Gateway returns {roomType, estimatedAreaM2, placements:[{item, position, reason}], products:[{query, quantity}]}.
2. Show the photo with numbered markers (absolute-positioned dots from x/y percentages in the JSON) and a legend.
3. Map products with the catalog search tool; Add to cart / requirements buttons.
4. Before/after: the original photo next to the same photo with the markers.

## Actions the user can take
- Add suggested items
- Retake photo

## Data you use
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `aiRuns` → `private repo = inject(AiRunsRepository);`  from `@data/repositories/ai-runs.repository`; type `AiRun` from `@data/models/ai-run.model` (owner: Wadea; shape: `team/entities/aiRuns.json`)

## Rules specific to this feature
- Never claim exact measurements; show 'estimated'.

## How AI works here (read this)
- Use ONLY `AiGateway` from `@core/ai` (built by Wadea). Read `src/app/core/ai/HOW-TO-BUILD-AN-AI-FEATURE.md` first. Code against `MockAiProvider`; the real provider is swapped in one line later, so your page must not care.
- Your prompt text and the expected JSON shape live in YOUR folder (`src/app/features/ai/room-scanner/room-scanner.prompt.ts`) and are passed to the gateway. Ask for structured JSON and validate it.
- Any product/service/venue the AI mentions must be a REAL id from the catalog (use the gateway's catalog search). Money, dates, quantities and availability are computed in code, never by the model.
- The user always confirms before anything is saved, bought or published. Show an "AI suggestion — check before you rely on it" note.
- Never put keys in the code. Never write the `aiRuns` collection (only the gateway does).
- Pages of other people link here with `<app-ai-slot feature="room-scanner">`: keep the URL and the query parameters (`?event=<id>`, `?product=<id>`) working.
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

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- Never call a model/LLM or hold an AI key outside the AiGateway (`@core/ai`).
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
