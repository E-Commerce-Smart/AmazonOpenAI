# TASKS — My dashboard (customer overview)

**Owner: Wadea** (`wadea`) · pages #66

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #66: My Dashboard

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "My Dashboard".
**File:** `src/app/features/dashboard/pages/my-dashboard/my-dashboard.page.ts` (plus components in `src/app/features/dashboard/components/` and services in `src/app/features/dashboard/services/`).
**URL:** `/dashboard` — already routed in `src/app/features/dashboard/dashboard.routes.ts`.
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** One page for a customer: orders in progress, rentals, bookings and events coming up, wishlist, recent orders and quick links.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The first page of a customer: what is happening with their orders, rentals, bookings and events, and where to go next. This is page #66 "My Dashboard" of the brief (One page for a customer: orders in progress, rentals, bookings and events coming up, wishlist, recent orders and quick links.). It lives at /dashboard, is for logged-in users, works with the data orders, rentals, bookings, events, favorites, and is built by Wadea.

## Minimum result (what counts as "done enough")
Five stat cards, the coming-up list and the recent orders of the logged-in customer, with links to the detail pages.

## How to test it
- Log in as a customer with an order, a booking and an event: the cards and both lists show them.
- A brand-new customer sees zeros and friendly empty texts, not errors.
- Cancelled orders and past events do not count as "in progress" or "coming up".
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Header: My space > Dashboard
- Links to /shop/orders, /rentals, /bookings, /events, /products/wishlist, /shop/cart
- Entities: orders, rentals, bookings, events, favorites

## Goal
The first page of a customer: what is happening with their orders, rentals, bookings and events, and where to go next.

## What to build
1. Read the logged-in user from AuthService.profile() and load orders, rentals, bookings, events and favorites of that user through the repositories.
2. Show 5 stat cards (orders in progress, active rentals, bookings coming up, events planned, wishlist) that link to the full pages.
3. Show "Coming up" (events, bookings and rentals sorted by date) and "Recent orders" (3 newest, with a status badge).
4. Two calls to action: plan a new event (/events/new) and browse equipment (/products). Quick links to the rest of My space.
5. All numbers come from my-dashboard.logic.ts (plain functions with unit tests).

## Data you use
- `orders` → `private repo = inject(OrdersRepository);`  from `@data/repositories/orders.repository`; type `Order` from `@data/models/order.model` (owner: Wadea; shape: `team/entities/orders.json`)
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)
- `events` → `private repo = inject(EventsRepository);`  from `@data/repositories/events.repository`; type `EventPlan` from `@data/models/event-plan.model` (owner: Raghad; shape: `team/entities/events.json`)
- `favorites` → `private repo = inject(FavoritesRepository);`  from `@data/repositories/favorites.repository`; type `Favorite` from `@data/models/favorite.model` (owner: Taimaa; shape: `team/entities/favorites.json`)

## Rules specific to this page
- Loading, error and empty states through <app-data-state>.
- The route guard is already set: no role or login code in the page.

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
