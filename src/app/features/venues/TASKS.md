# TASKS — Venues marketplace

**Owner: Sara Aldoulat** (`sara-aldoulat`) · pages #20, #21, #22

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #20: Venues Listing

> Copy everything below into your AI assistant. Owner: **Sara Aldoulat**. Read RULES.md first.

**Task:** build the page "Venues Listing".
**File:** `src/app/features/venues/pages/venues-listing/venues-listing.page.ts` (plus components in `src/app/features/venues/components/` and services in `src/app/features/venues/services/`).
**URL:** `/venues` — already routed in `src/app/features/venues/venues.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Filters: location, price, capacity, event type, amenities, dates.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Find a venue by location, price, capacity and amenities. This is page #20 "Venues Listing" of the brief (Filters: location, price, capacity, event type, amenities, dates.). It lives at /venues, is for everybody, works with the data venues, and is built by Sara Aldoulat.

## Minimum result (what counts as "done enough")
Venue grid with city, capacity, price, amenities and date filters.

## How to test it
- Capacity 200: only venues with capacity >= 200 remain.
- Date filter hides a venue whose blockedDates contain it.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Card -> #21 Venue Details
- Venues created in #45 (Sara Alrjoub)
- AI slot -> /ai/layout-optimizer (Eyad)

## Goal
Find a venue by location, price, capacity and amenities.

## What to build
1. Filters: city, capacity (min guests), max price/day, event type, amenities (checkboxes), date (hide venues already booked on that date using the venue's blockedDates).
2. Cards: photo, name, city, capacity, price per day, rating, amenities icons. Link to /venues/<id>.
3. Sort and paginate like the other listings.

## Data you use
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)

## Rules specific to this page
- Date filter uses `blockedDates` of the venue only (no other collection).

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="layout-optimizer" label="Plan my seating layout" />` — place: A small link near the capacity filter. (the feature "AI Venue Layout Optimizer" is built by Eyad).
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

# READY PROMPT — Page #21: Venue Details

> Copy everything below into your AI assistant. Owner: **Sara Aldoulat**. Read RULES.md first.

**Task:** build the page "Venue Details".
**File:** `src/app/features/venues/pages/venue-details/venue-details.page.ts` (plus components in `src/app/features/venues/components/` and services in `src/app/features/venues/services/`).
**URL:** `/venues/:id` — already routed in `src/app/features/venues/venues.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Photos, capacity, prices, amenities, dates, terms.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Everything about a venue and a Book button. This is page #21 "Venue Details" of the brief (Photos, capacity, prices, amenities, dates, terms.). It lives at /venues/:id, is for everybody, works with the data venues, reviews, and is built by Sara Aldoulat.

## Minimum result (what counts as "done enough")
Venue info, availability calendar (blocked + booked days) and a Book button.

## How to test it
- Blocked dates appear marked in the calendar.
- Book button leads to /venues/<id>/book.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Book -> #22 Venue Booking
- Calendar uses bookings (#22, accepted in #46)
- AI slot -> /ai/layout-optimizer

## Goal
Everything about a venue and a Book button.

## What to build
1. Photo gallery, description, capacity (seated / standing), price per day / hour, amenities, address with city, rules and terms, cancellation policy text.
2. Availability calendar (simple month grid) marking blockedDates and already booked days from `bookings` where venueId matches and status is accepted.
3. Reviews average + list.
4. Button 'Book this venue' -> /venues/<id>/book.

## Data you use
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)
- `reviews` → `private repo = inject(ReviewsRepository);`  from `@data/repositories/reviews.repository`; type `Review` from `@data/models/review.model` (owner: Taimaa; shape: `team/entities/reviews.json`)

## Rules specific to this page
- The calendar is display only; the booking page does the validation.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="layout-optimizer" label="Find the best layout for this venue" />` — place: Next to the capacity block. (the feature "AI Venue Layout Optimizer" is built by Eyad).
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

# READY PROMPT — Page #22: Venue Booking

> Copy everything below into your AI assistant. Owner: **Sara Aldoulat**. Read RULES.md first.

**Task:** build the page "Venue Booking".
**File:** `src/app/features/venues/pages/venue-booking/venue-booking.page.ts` (plus components in `src/app/features/venues/components/` and services in `src/app/features/venues/services/`).
**URL:** `/venues/:id/book` — already routed in `src/app/features/venues/venues.routes.ts`.
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** Date, time, attendees, requirements -> request.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Request to book a venue for a date and time. This is page #22 "Venue Booking" of the brief (Date, time, attendees, requirements -> request.). It lives at /venues/:id/book, is for logged-in users, works with the data venues, bookings, events, and is built by Sara Aldoulat.

## Minimum result (what counts as "done enough")
Validated venue request (date, time range, attendees <= capacity) creating a pending booking.

## How to test it
- Attendees above capacity: error.
- End time before start time: error.
- A date already blocked: refused with a message.
- Valid submit: pending record shows in My Bookings.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- #19 My Bookings
- #46 Manage Bookings accepts it
- AI slot -> /ai/layout-optimizer

## Goal
Request to book a venue for a date and time.

## What to build
1. Reactive form: date (not past, not in blockedDates), start time, end time (end after start), attendees (1..venue capacity), requirements (textarea), optional link to one of the user's events.
2. Price summary: hours or days x venue price + deposit if defined.
3. Submit: BookingsRepository.create({ kind: 'venue', status: 'pending', ... }). Check again just before saving that no accepted booking overlaps the same date/time.
4. Redirect to My Bookings with a success message.

## Data you use
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)
- `events` → `private repo = inject(EventsRepository);`  from `@data/repositories/events.repository`; type `EventPlan` from `@data/models/event-plan.model` (owner: Raghad; shape: `team/entities/events.json`)

## Rules specific to this page
- Attendees can never exceed capacity.
- Pending booking only; the company decides.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="layout-optimizer" label="Suggest an optimal layout for my guests" />` — place: Under the attendees field. (the feature "AI Venue Layout Optimizer" is built by Eyad).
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
