# READY PROMPT — Module #23: Smart Inventory & Equipment Tracking

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build "Smart Inventory & Equipment Tracking".
**Folder:** `src/app/features/advanced/inventory-tracking/` (page: `inventory-tracking.page.ts`, routes: `inventory-tracking.routes.ts`; add components/services inside this folder).
**URL:** `/modules/inventory-tracking` — already routed (frozen app.routes.ts).
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Per-unit tracking with QR/barcode: location, condition, status, handover & return.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Every physical unit has a record, a printable QR code value, and a history of handovers and returns. This is module #23 "Smart Inventory & Equipment Tracking" (Per-unit tracking with QR/barcode: location, condition, status, handover & return.). It lives at /modules/inventory-tracking, works with the data inventoryItems, products, rentals, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Create units with codes, search by code, hand over/return with history.

## How to test it
- Create 5 units: codes are unique.
- Hand over then return updates status and history.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Used by #43 Manage Rentals and #44 Inventory
- AI slot -> /ai/condition-checker

## Inputs
- Product, unit code or scanned QR text
- Location, condition, status

## Output
Every physical unit has a record, a printable QR code value, and a history of handovers and returns.

## What to build
1. Page with a table of `inventoryItems` for the company: code, product, location, condition (new/good/fair/poor), status (available/rented/maintenance/lost).
2. Add units in bulk: choose a product + number -> create that many records with codes like PRD-<productId>-001.
3. Show the code as text and as a QR image. Without adding a package, show the code in a monospaced box with a 'Copy' button, and put a TODO: Wadea can add a QR package through a request file.
4. Handover / return buttons: change status, add a history entry {date, action, note}. A search box finds a unit by typing or pasting its code.
5. Link from each rental in manage-rentals to the assigned units (field `assignedUnitIds` if the model has it).

## Actions the user can take
- Add units
- Search by code
- Hand over
- Return
- Change condition

## Data you use
- `inventoryItems` → `private repo = inject(InventoryItemsRepository);`  from `@data/repositories/inventory-items.repository`; type `InventoryItem` from `@data/models/inventory-item.model` (owner: Sara Alrjoub; shape: `team/entities/inventoryItems.json`)
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)

## Rules specific to this module
- No camera scanning in this task - typing/pasting the code is enough.
- Condition checking by AI is a separate module (Eyad): only add an <app-ai-slot feature="condition-checker">.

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
