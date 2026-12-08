# TASKS — Company / seller dashboard

**Owner: Sara Alrjoub** (`sara-alrjoub`) · pages #41, #42, #43, #44, #45, #46, #47, #48, #49, #50

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #41: Dashboard Home

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Dashboard Home".
**File:** `src/app/features/seller/pages/dashboard-home/dashboard-home.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Sales, rental revenue, active rentals, top products, revenue by period.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The seller's start page: how the business is doing today. This is page #41 "Dashboard Home" of the brief (Sales, rental revenue, active rentals, top products, revenue by period.). It lives at /seller, is for company/provider users, works with the data orders, rentals, bookings, products, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
KPI cards, 6-month revenue bars, top 5 products and attention list for the seller's company only.

## How to test it
- Log in as company A: numbers exclude company B's data.
- Attention list links open the right seller pages.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Links to #43, #46, #44
- AI slots -> /ai/pricing-advisor (Wadea), /ai/seller-assistant (Eyad)

## Goal
The seller's start page: how the business is doing today.

## What to build
1. Find the seller's company with AuthService.profile().companyId and load only that company's orders, rentals, bookings and products (filter by companyId).
2. KPI cards: total sales (sum of paid orders), rental revenue, active rentals, pending bookings, low-stock products.
3. Revenue by period: a simple bar chart drawn with plain HTML/CSS (div heights) for the last 6 months, with a switch Week / Month / Year.
4. Top 5 products table (units sold) and a 'Needs attention' list (pending rentals, pending bookings, late returns) with links to the right pages.

## Data you use
- `orders` → `private repo = inject(OrdersRepository);`  from `@data/repositories/orders.repository`; type `Order` from `@data/models/order.model` (owner: Wadea; shape: `team/entities/orders.json`)
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)

## Rules specific to this page
- Plain calculations; no chart library (Wadea owns package.json).
- Loading/empty/error states for each card.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="pricing-advisor" label="Get pricing suggestions" />` — place: A card at the bottom of the dashboard. (the feature "AI Dynamic Pricing Advisor" is built by Wadea).
- `<app-ai-slot feature="seller-assistant" label="Ask the AI seller assistant" />` — place: A small help button in the page header. (the feature "AI Seller Assistant" is built by Eyad).
That is ALL you do for AI. The tag only shows a button that opens /ai/<feature>; the AI owner builds that page. Keep the tag even though the target page may still be a placeholder.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #42: Manage Products

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Manage Products".
**File:** `src/app/features/seller/pages/manage-products/manage-products.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/products` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** CRUD products, prices, quantities, photos, offer type.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Full CRUD for the company's products. This is page #42 "Manage Products" of the brief (CRUD products, prices, quantities, photos, offer type.). It lives at /seller/products, is for company/provider users, works with the data products, categories, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Product table + validated add/edit/delete form saved with the company's id.

## How to test it
- Create a product: it appears in #6 for customers.
- Negative price or quantity: refused.
- Edit another company's product id in the URL: not found.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Products feed #6, #7, #44 inventory
- Categories from #56
- AI slots -> /ai/seller-assistant, /ai/image-enhancer (Eyad)

## Goal
Full CRUD for the company's products.

## What to build
1. Table of the company's products: photo, name, category, price, rent price/day, quantity, offer type (sale/rent/both), status, Edit and Delete.
2. Add/Edit form (reactive, validated): name (required), category (select from `categories`), description, price >= 0, rent price/day >= 0, total quantity >= 0 (integer), offer type, specs (key/value rows you can add/remove), photos (list of image URLs - a plain text input for each; file upload is not part of this task).
3. Delete asks for confirmation. Saving uses ProductsRepository with companyId and a company snapshot {name, logoUrl}.
4. Search box + category filter + pagination.

## Data you use
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `categories` → `private repo = inject(CategoriesRepository);`  from `@data/repositories/categories.repository`; type `Category` from `@data/models/category.model` (owner: Taimaa; shape: `team/entities/categories.json`)

## Rules specific to this page
- Each product must belong to the seller's company (companyId from the profile).

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="seller-assistant" label="Fill this form from a photo" />` — place: A button at the top of the Add/Edit form. (the feature "AI Seller Assistant" is built by Eyad).
- `<app-ai-slot feature="image-enhancer" label="Improve photos" />` — place: Under the photos list. (the feature "AI Product Image Enhancer" is built by Taimaa).
That is ALL you do for AI. The tag only shows a button that opens /ai/<feature>; the AI owner builds that page. Keep the tag even though the target page may still be a placeholder.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #43: Manage Rentals

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Manage Rentals".
**File:** `src/app/features/seller/pages/manage-rentals/manage-rentals.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/rentals` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Accept/reject, track delivery & return, update equipment status.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Handle the incoming rental requests of the company. This is page #43 "Manage Rentals" of the brief (Accept/reject, track delivery & return, update equipment status.). It lives at /seller/rentals, is for company/provider users, works with the data rentals, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Table with status filter and valid transition buttons (accept, reject, delivered, returned, late).

## How to test it
- From 'requested' you can only accept/reject.
- Mark returned: the quantity is available again in #44.
- Reject asks for confirmation.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Rentals created on #12 Rental Checkout (Wadea)
- Customer sees status in #14, #15
- May call EmailService 'rental-update' when available
- AI slot -> /ai/condition-checker (Eyad)

## Goal
Handle the incoming rental requests of the company.

## What to build
1. Table of the company's rentals with filters by status (requested, accepted, rejected, delivered, returned, late, cancelled).
2. Row actions by status: Accept / Reject (requested), Mark delivered (accepted), Mark returned (delivered), Mark late (past end date).
3. Each change = RentalsRepository.update(id, { status, history: [...] }) and, for returned items, add a condition note.
4. Details drawer: customer, dates, quantity, address, payment info, notes.
5. Email (optional, only if `EmailService` from `@core/email/email.service` exists in your copy): after the action succeeds call `this.email.send({ to, template: 'rental-update', data: {...} })` and do NOT block the page on it; if it fails just log it. You never write email text or SMTP code (Alaa's job).

## Data you use
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)

## Rules specific to this page
- Only allow valid status transitions (write the allowed next statuses in one small object at the top of the file).
- Ask for confirmation on Reject.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="condition-checker" label="Check condition from a photo" />` — place: Inside the 'Mark returned' dialog. (the feature "AI Equipment Condition Checker" is built by Eyad).
That is ALL you do for AI. The tag only shows a button that opens /ai/<feature>; the AI owner builds that page. Keep the tag even though the target page may still be a placeholder.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #44: Inventory Management

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Inventory Management".
**File:** `src/app/features/seller/pages/inventory-management/inventory-management.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/inventory` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Available / sold / rented quantities; stop over-selling.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
See and correct the available / sold / rented quantities so we never oversell. This is page #44 "Inventory Management" of the brief (Available / sold / rented quantities; stop over-selling.). It lives at /seller/inventory, is for company/provider users, works with the data products, inventoryItems, rentals, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Table with total / sold / rented / available per product and safe quantity editing.

## How to test it
- Available = total - sold - rented (unit test).
- Setting total below sold + rented: refused.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Uses the rental engine (Wadea) for rented counts
- Opens units of module #23 (yours)
- AI slot -> /ai/condition-checker

## Goal
See and correct the available / sold / rented quantities so we never oversell.

## What to build
1. Table per product: total, sold, currently rented (overlapping active rentals today), available = total - sold - rented. Colour low stock.
2. Edit total quantity inline with validation (not below sold + rented).
3. Click a product to see its `inventoryItems` (single units with code, condition, status) - this links to the QR module (#23, also yours).
4. Use the availability function from @core/rental-engine to compute the rented number; do not copy the formula.

## Data you use
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `inventoryItems` → `private repo = inject(InventoryItemsRepository);`  from `@data/repositories/inventory-items.repository`; type `InventoryItem` from `@data/models/inventory-item.model` (owner: Sara Alrjoub; shape: `team/entities/inventoryItems.json`)
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)

## Rules specific to this page
- Never allow a negative available quantity.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="condition-checker" label="Check an item's condition" />` — place: Button on each inventory item row. (the feature "AI Equipment Condition Checker" is built by Eyad).
That is ALL you do for AI. The tag only shows a button that opens /ai/<feature>; the AI owner builds that page. Keep the tag even though the target page may still be a placeholder.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #45: Manage Services

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Manage Services".
**File:** `src/app/features/seller/pages/manage-services/manage-services.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/services` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** CRUD services, packages, dates.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
CRUD for the company's services, venues, catering offers and packages. This is page #45 "Manage Services" of the brief (CRUD services, packages, dates.). It lives at /seller/services, is for company/provider users, works with the data services, venues, catering, packages, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Four tabs (services, venues, catering, packages) each with validated CRUD.

## How to test it
- Create a venue: it shows in #20.
- Delete a package: confirm step.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Feeds #16, #20, #23
- AI slot -> /ai/package-builder (Eyad)

## Goal
CRUD for the company's services, venues, catering offers and packages.

## What to build
1. Tabs: Services | Venues | Catering | Packages. Each tab has a table + Add/Edit form (reactive, validated) with the fields of its model (see the generated model files).
2. Packages tab: name, description, list of included items (products/services picked from lists), total price, published flag.
3. Availability dates: a simple list of blocked dates you can add/remove.
4. Delete with confirmation. Everything is saved with the company's id.

## Data you use
- `services` → `private repo = inject(ServicesRepository);`  from `@data/repositories/services.repository`; type `Service` from `@data/models/service.model` (owner: Sara Aldoulat; shape: `team/entities/services.json`)
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)
- `catering` → `private repo = inject(CateringRepository);`  from `@data/repositories/catering.repository`; type `CateringOffer` from `@data/models/catering-offer.model` (owner: Sara Aldoulat; shape: `team/entities/catering.json`)
- `packages` → `private repo = inject(PackagesRepository);`  from `@data/repositories/packages.repository`; type `EventPackage` from `@data/models/event-package.model` (owner: Sara Alrjoub; shape: `team/entities/packages.json`)

## Rules specific to this page
- Use the right repository per tab (ServicesRepository, VenuesRepository, CateringRepository, PackagesRepository).

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="package-builder" label="Build a package with AI" />` — place: Button on the Packages tab. (the feature "AI Package Builder" is built by Eyad).
That is ALL you do for AI. The tag only shows a button that opens /ai/<feature>; the AI owner builds that page. Keep the tag even though the target page may still be a placeholder.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #46: Manage Bookings

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Manage Bookings".
**File:** `src/app/features/seller/pages/manage-bookings/manage-bookings.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/bookings` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Accept/reject and update booking status.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Accept or reject booking requests of services, venues and catering. This is page #46 "Manage Bookings" of the brief (Accept/reject and update booking status.). It lives at /seller/bookings, is for company/provider users, works with the data bookings, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Accept/reject/complete bookings with details drawer and blocked-date update.

## How to test it
- Accepting blocks the date in the venue/service.
- Reject needs a reason.
- Already-booked date shows a warning.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Bookings come from #18, #22, #25
- Customer sees the change in #19
- May call EmailService 'booking-update' when available

## Goal
Accept or reject booking requests of services, venues and catering.

## What to build
1. Table of the company's bookings filtered by status and kind.
2. Actions: Accept, Reject (with a reason textarea), Mark completed. Update through BookingsRepository.update.
3. Details drawer: customer, event date, guests, notes, price.
4. When accepted, the date becomes blocked for that venue/service (add the date to blockedDates through the matching repository).
5. Email (optional, only if `EmailService` from `@core/email/email.service` exists in your copy): after the action succeeds call `this.email.send({ to, template: 'booking-update', data: {...} })` and do NOT block the page on it; if it fails just log it. You never write email text or SMTP code (Alaa's job).

## Data you use
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)

## Rules specific to this page
- Same status-transition rule as manage-rentals.
- Warn if the date is already booked.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #47: Availability Calendar

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Availability Calendar".
**File:** `src/app/features/seller/pages/availability-calendar/availability-calendar.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/calendar` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Booked vs available dates.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
A month calendar of booked vs free days. This is page #47 "Availability Calendar" of the brief (Booked vs available dates.). It lives at /seller/calendar, is for company/provider users, works with the data rentals, bookings, products, services, venues, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Month grid colouring free/booked/blocked days for one chosen item.

## How to test it
- A rental over 3 days colours exactly the billed days.
- Previous/next month and today buttons work.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Reads rentals (#43) and bookings (#46)

## Goal
A month calendar of booked vs free days.

## What to build
1. Month grid built with plain @for (7 columns). Navigation: previous/next month, today.
2. Choose what to look at: a product, service or venue (select). Mark days: green = free, red = booked/rented, grey = blocked.
3. Click a day to list the rentals/bookings on it.
4. Data: rentals and bookings of the company for the selected item.

## Data you use
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `services` → `private repo = inject(ServicesRepository);`  from `@data/repositories/services.repository`; type `Service` from `@data/models/service.model` (owner: Sara Aldoulat; shape: `team/entities/services.json`)
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)

## Rules specific to this page
- Display only; changing statuses happens in the other pages.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #48: Manage Orders

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Manage Orders".
**File:** `src/app/features/seller/pages/manage-orders/manage-orders.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/orders` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Track sales orders, update delivery status.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Track and update sales orders. This is page #48 "Manage Orders" of the brief (Track sales orders, update delivery status.). It lives at /seller/orders, is for company/provider users, works with the data orders, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Order table with valid delivery status transitions and details drawer.

## How to test it
- processing -> shipped -> delivered only in order.
- Customer sees the new status in #35.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Orders created on #31-#32 (Wadea)
- Revenue shows in #41, #49

## Goal
Track and update sales orders.

## What to build
1. Table of the company's orders: number, customer, date, total, payment status, delivery status.
2. Update delivery status (processing -> shipped -> delivered, or cancelled) with OrdersRepository.update.
3. Details drawer with items and the delivery address.
4. Filters by status and date range; pagination.

## Data you use
- `orders` → `private repo = inject(OrdersRepository);`  from `@data/repositories/orders.repository`; type `Order` from `@data/models/order.model` (owner: Wadea; shape: `team/entities/orders.json`)

## Rules specific to this page
- Only valid status transitions.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #49: Financial Reports

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Financial Reports".
**File:** `src/app/features/seller/pages/financial-reports/financial-reports.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/reports` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Sales, rental revenue, bookings, performance.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Money reports for the company. This is page #49 "Financial Reports" of the brief (Sales, rental revenue, bookings, performance.). It lives at /seller/reports, is for company/provider users, works with the data orders, rentals, bookings, payments, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Date-range totals for sales, rentals and bookings with CSV export.

## How to test it
- Totals equal the sum of paid records in the range (unit test the maths).
- CSV opens correctly.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Reads orders, rentals, bookings, payments
- Admin version is #59
- AI slot -> /ai/seller-assistant

## Goal
Money reports for the company.

## What to build
1. Date range filter (default: last 30 days).
2. Cards: sales, rental revenue, bookings revenue, number of orders, average order value.
3. Table by day or month; CSV export built with a Blob and a download link (client side only).
4. Revenue split: sales vs rentals vs bookings as three coloured bars.

## Data you use
- `orders` → `private repo = inject(OrdersRepository);`  from `@data/repositories/orders.repository`; type `Order` from `@data/models/order.model` (owner: Wadea; shape: `team/entities/orders.json`)
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)
- `payments` → `private repo = inject(PaymentsRepository);`  from `@data/repositories/payments.repository`; type `Payment` from `@data/models/payment.model` (owner: Wadea; shape: `team/entities/payments.json`)

## Rules specific to this page
- Plain calculations over repositories; filter payments with status paid only.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="seller-assistant" label="Explain these numbers" />` — place: Button under the cards. (the feature "AI Seller Assistant" is built by Eyad).
That is ALL you do for AI. The tag only shows a button that opens /ai/<feature>; the AI owner builds that page. Keep the tag even though the target page may still be a placeholder.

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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

# READY PROMPT — Page #50: Company Profile Management

> Copy everything below into your AI assistant. Owner: **Sara Alrjoub**. Read RULES.md first.

**Task:** build the page "Company Profile Management".
**File:** `src/app/features/seller/pages/company-profile-management/company-profile-management.page.ts` (plus components in `src/app/features/seller/components/` and services in `src/app/features/seller/services/`).
**URL:** `/seller/profile` — already routed in `src/app/features/seller/seller.routes.ts`.
**Access:** company / provider users — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Edit name, logo, description, contact, location, gallery.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Let the company edit its public profile. This is page #50 "Company Profile Management" of the brief (Edit name, logo, description, contact, location, gallery.). It lives at /seller/profile, is for company/provider users, works with the data companies, and is built by Sara Alrjoub.

## Minimum result (what counts as "done enough")
Edit the company's public profile with live preview and save.

## How to test it
- Save a new name: #5 Company Profile shows it.
- Status field cannot be edited.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Public view is #5 (Taimaa)
- Company approval is handled in #53 (Alaa)

## Goal
Let the company edit its public profile.

## What to build
1. Reactive form with the fields of `companies`: name, description, logo URL, contact email/phone, city/address, gallery URLs (add/remove rows), social links.
2. Preview card showing how the public profile will look.
3. Save with CompaniesRepository.update(companyId, {...}); show success/failure.

## Data you use
- `companies` → `private repo = inject(CompaniesRepository);`  from `@data/repositories/companies.repository`; type `Company` from `@data/models/company.model` (owner: Taimaa; shape: `team/entities/companies.json`)

## Rules specific to this page
- Never change the company's approval status here (that belongs to the admin and security part).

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
- Explain what you built in plain words at the level of the teammate, and name the files you changed.

## Do NOT
- Do not edit files outside your zone (check with `npm run who -- <path>`); do not import from another feature folder.
- Do not edit generated files (`src/app/data/**`, `mock-data/**`); data shapes change through `team/entities/<c>.json` + `npm run gen` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).
- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call `EmailService.send(...)` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.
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
