# READY PROMPT — Module #32: Aramex Delivery (mock)

> Copy everything below into your AI assistant. Owner: **Alaa**. Read RULES.md first.

**Task:** build "Aramex Delivery (mock)".
**Folder:** `src/app/features/advanced/aramex-shipping/` (page: `aramex-shipping.page.ts`, routes: `aramex-shipping.routes.ts`; add components/services inside this folder).
**URL:** `/modules/aramex-shipping` — already routed (frozen app.routes.ts).
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** Mock Aramex delivery: price from city and weight, a fake tracking number (AWB) and tracking statuses. Provides the delivery choice and the shipment tracking components that checkout and order details place.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
A delivery price, a fake tracking number (AWB) and tracking statuses for an order, shown as two components that checkout and order details place. This is module #32 "Aramex Delivery (mock)" (Mock Aramex delivery: price from city and weight, a fake tracking number (AWB) and tracking statuses. Provides the delivery choice and the shipment tracking components that checkout and order details place.). It lives at /modules/aramex-shipping, works with the data orders, and is built by Alaa.

## Minimum result (what counts as "done enough")
A price from city and weight, a delivery choice component, a fake tracking number and a tracking timeline component for an order.

## How to test it
- The price changes with the city and the weight, and is never negative.
- The tracking component shows each status and an empty state when the order has no shipment.
- A status change calls notify() once, and not when the status did not change.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- <app-delivery-choice> is placed in Checkout #31 and <app-shipment-tracking> in Order Details #35 by Wadea
- Uses orders (Wadea): the optional shipping field

## Inputs
- An order that has a delivery address
- City and total weight of the order

## Output
A delivery price, a fake tracking number (AWB) and tracking statuses for an order, shown as two components that checkout and order details place.

## What to build
1. Your own module only: src/app/features/advanced/aramex-shipping/. Do NOT edit shop/pages/checkout or shop/pages/order-details: Wadea places your two tags.
2. Price rules (a plain pure function, tested): a price from the city and the weight, with named constants. The result is a number in JOD.
3. Component <app-delivery-choice>: the customer picks Aramex delivery or pick-up. It takes the order city and weight as inputs and emits { method, price }. Wadea puts the price into totals.deliveryFee; do not add a second delivery price anywhere.
4. Component <app-shipment-tracking>: takes an order as input and shows order.shipping (carrier, trackingNo, status) as a simple timeline. Loading, empty (no shipment) and error states.
5. Mock carrier service: creates the fake AWB and moves the status created > picked-up > in-transit > out-for-delivery > delivered. A real Aramex API can replace it later without changing the screens (keep it behind one small service).
6. Page /modules/aramex-shipping: the tracking page for one order, using the same tracking component.
7. Tell the customer about each status change with NotificationService.notify() (read src/app/core/notifications/README.md first: notify only on a real change, never the person who did the action).

## Actions the user can take
- Choose delivery
- Track shipment

## Data you use
- `orders` → `private repo = inject(OrdersRepository);`  from `@data/repositories/orders.repository`; type `Order` from `@data/models/order.model` (owner: Wadea; shape: `team/entities/orders.json`)

## Rules specific to this module
- Mock only: no real Aramex call, no keys.
- The orders entity already has the optional shipping field (carrier, price, trackingNo, status). Use it through OrdersRepository; never write the database directly.
- Plain CRUD and small functions, no AI.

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
