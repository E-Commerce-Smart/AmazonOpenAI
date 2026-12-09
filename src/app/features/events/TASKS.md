# TASKS — Event planning

**Owner: Raghad** (`raghad`) · pages #26, #27, #28, #29

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #26: Create Event

> Copy everything below into your AI assistant. Owner: **Raghad**. Read RULES.md first.

**Task:** build the page "Create Event".
**File:** `src/app/features/events/pages/create-event/create-event.page.ts` (plus components in `src/app/features/events/components/` and services in `src/app/features/events/services/`).
**URL:** `/events/new` — already routed in `src/app/features/events/events.routes.ts`.
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** Name, type, date, location, attendees, budget, description, venue photo.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Create a new event plan. This is page #26 "Create Event" of the brief (Name, type, date, location, attendees, budget, description, venue photo.). It lives at /events/new, is for logged-in users, works with the data events, and is built by Raghad.

## Minimum result (what counts as "done enough")
Validated form that creates an event (status 'planning') and opens its details page.

## How to test it
- Past date, 0 attendees, negative budget: errors.
- Valid submit: new events record with ownerId = current user, redirect to /events/<id>.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Event shows in #27 My Events and #28 Event Details
- Booking pages (#18, #22, #25) can link to it with eventId
- AI slots -> /ai/event-designer and /ai/budget-planner (Eyad)

## Goal
Create a new event plan.

## What to build
1. Reactive form: name (required, min 3), type (wedding, conference, birthday, exhibition, other), date (not in the past), city/location, attendees (1..100000), budget (>= 0), description (max 1000), venue photo URL (optional).
2. Preview the budget per guest live (budget / attendees).
3. Submit: EventsRepository.create({ ownerId from AuthService.profile(), status: 'planning', ... }) then go to /events/<newId>.
4. Disable the button while saving; show errors.

## Data you use
- `events` → `private repo = inject(EventsRepository);`  from `@data/repositories/events.repository`; type `EventPlan` from `@data/models/event-plan.model` (owner: Raghad; shape: `team/entities/events.json`)

## Rules specific to this page
- All fields validated; the date cannot be in the past.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="event-designer" label="Design my event with AI" />` — place: A banner at the top of the form. (the feature "AI Event Designer" is built by Eyad).
- `<app-ai-slot feature="budget-planner" label="Split my budget with AI" />` — place: Next to the budget field. (the feature "AI Budget Planner" is built by Eyad).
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

# READY PROMPT — Page #27: My Events

> Copy everything below into your AI assistant. Owner: **Raghad**. Read RULES.md first.

**Task:** build the page "My Events".
**File:** `src/app/features/events/pages/my-events/my-events.page.ts` (plus components in `src/app/features/events/components/` and services in `src/app/features/events/services/`).
**URL:** `/events` — already routed in `src/app/features/events/events.routes.ts`.
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** List with edit / delete / track.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The list of the user's events. This is page #27 "My Events" of the brief (List with edit / delete / track.). It lives at /events, is for logged-in users, works with the data events, and is built by Raghad.

## Minimum result (what counts as "done enough")
List of the user's events with status filter, edit dialog and delete with confirmation.

## How to test it
- Only your events show.
- Delete asks for confirmation; after confirming the record is gone.
- Empty state shows the create button.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Row -> #28
- Create -> #26
- Multi-event module #27 (yours) reads the same list

## Goal
The list of the user's events.

## What to build
1. Cards or table: name, type, date, city, attendees, budget, status badge, progress bar (requirements done / total).
2. Actions: Open, Edit (inline dialog with the create form), Delete (confirm).
3. Filter by status (planning, confirmed, done, cancelled) and sort by date.
4. Empty state with a big 'Create your first event' button.

## Data you use
- `events` → `private repo = inject(EventsRepository);`  from `@data/repositories/events.repository`; type `EventPlan` from `@data/models/event-plan.model` (owner: Raghad; shape: `team/entities/events.json`)

## Rules specific to this page
- Only the current user's events (filter by ownerId).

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

# READY PROMPT — Page #28: Event Details

> Copy everything below into your AI assistant. Owner: **Raghad**. Read RULES.md first.

**Task:** build the page "Event Details".
**File:** `src/app/features/events/pages/event-details/event-details.page.ts` (plus components in `src/app/features/events/components/` and services in `src/app/features/events/services/`).
**URL:** `/events/:id` — already routed in `src/app/features/events/events.routes.ts`.
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** Venue, equipment, services, catering, budget, linked orders/bookings.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
One place to see everything that belongs to an event. This is page #28 "Event Details" of the brief (Venue, equipment, services, catering, budget, linked orders/bookings.). It lives at /events/:id, is for logged-in users, works with the data events, rentals, orders, bookings, eventRequirements, and is built by Raghad.

## Minimum result (what counts as "done enough")
Event summary plus tables for requirements, bookings, rentals, orders and an editable schedule.

## How to test it
- Create a booking with eventId = this event: it appears under Bookings.
- Edit the schedule rows and reload: they persist.
- No link is stored on the event for orders/bookings (check the the database record).
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Requirements -> #29
- Bookings/rentals/orders come from #19, #14, #34 pointing at the event with eventId
- AI slots -> /ai/schedule-generator, /ai/feasibility-analyzer, /ai/risk-planner

## Goal
One place to see everything that belongs to an event.

## What to build
1. Load the event by :id and in parallel its requirements, bookings, rentals and orders (filter by eventId). Remember: links go FROM those records TO the event, never the other way.
2. Sections: Summary (editable), Budget (planned vs spent bar), Requirements (counts per status), Bookings, Rentals, Orders (each as a small table with status and a link), Schedule (list of items stored on the event, editable rows).
3. Buttons: Add requirements -> /events/<id>/requirements, Edit, Delete.

## Data you use
- `events` → `private repo = inject(EventsRepository);`  from `@data/repositories/events.repository`; type `EventPlan` from `@data/models/event-plan.model` (owner: Raghad; shape: `team/entities/events.json`)
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)
- `orders` → `private repo = inject(OrdersRepository);`  from `@data/repositories/orders.repository`; type `Order` from `@data/models/order.model` (owner: Wadea; shape: `team/entities/orders.json`)
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)
- `eventRequirements` → `private repo = inject(EventRequirementsRepository);`  from `@data/repositories/event-requirements.repository`; type `EventRequirement` from `@data/models/event-requirement.model` (owner: Raghad; shape: `team/entities/eventRequirements.json`)

## Rules specific to this page
- The schedule is a plain editable list saved into the event. Generating it with AI is another module.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="schedule-generator" label="Generate a schedule with AI" />` — place: Button in the Schedule section. (the feature "AI Event Schedule Generator" is built by Eyad).
- `<app-ai-slot feature="feasibility-analyzer" label="Is my plan realistic?" />` — place: Card in the Summary section. (the feature "AI Event Feasibility Analyzer" is built by Alaa).
- `<app-ai-slot feature="risk-planner" label="What could go wrong?" />` — place: Card at the bottom. (the feature "AI Risk & Contingency Planner" is built by Alaa).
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

# READY PROMPT — Page #29: Event Requirements

> Copy everything below into your AI assistant. Owner: **Raghad**. Read RULES.md first.

**Task:** build the page "Event Requirements".
**File:** `src/app/features/events/pages/event-requirements/event-requirements.page.ts` (plus components in `src/app/features/events/components/` and services in `src/app/features/events/services/`).
**URL:** `/events/:id/requirements` — already routed in `src/app/features/events/events.routes.ts`.
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** Needs checklist; search items and link them to the event.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The checklist of what the event needs, linked to real items. This is page #29 "Event Requirements" of the brief (Needs checklist; search items and link them to the event.). It lives at /events/:id/requirements, is for logged-in users, works with the data eventRequirements, products, services, and is built by Raghad.

## Minimum result (what counts as "done enough")
Checklist CRUD with status, quantity, linking to a real product/service and a progress bar.

## How to test it
- Add a requirement, link a product: the snapshot (name, price) is saved with its id.
- Change status to done: progress bar updates.
- Total estimated cost sums linked items.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Search panel reads products/services (#6, #16)
- Used by #28 and the Event Dashboard module (#25)
- AI slot -> /ai/equipment-recommendation can add requirements here via ?event=<id>

## Goal
The checklist of what the event needs, linked to real items.

## What to build
1. List of `eventRequirements` of the event: title, category (equipment, venue, catering, service, other), quantity, status (todo, linked, booked, done), linked item (productId/serviceId + snapshot).
2. Add a requirement manually, or search products/services in a side panel (text + category) and click 'Link to this requirement' / 'Add as requirement'.
3. Change status, edit quantity, remove. Show total estimated cost from the linked items.
4. Progress bar at the top.

## Data you use
- `eventRequirements` → `private repo = inject(EventRequirementsRepository);`  from `@data/repositories/event-requirements.repository`; type `EventRequirement` from `@data/models/event-requirement.model` (owner: Raghad; shape: `team/entities/eventRequirements.json`)
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `services` → `private repo = inject(ServicesRepository);`  from `@data/repositories/services.repository`; type `Service` from `@data/models/service.model` (owner: Sara Aldoulat; shape: `team/entities/services.json`)

## Rules specific to this page
- Link with ids + a small snapshot (name, price); never copy the whole item.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="equipment-recommendation" label="Suggest equipment for this event" />` — place: Button at the top of the list. (the feature "AI Equipment Recommendation" is built by Taimaa).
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
