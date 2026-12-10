# TASKS — Service provider dashboard (venues, catering, services)

**Owner: Wadea** (`wadea`) · pages #60, #61, #62, #63, #64, #65

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #60: Provider Home

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "Provider Home".
**File:** `src/app/features/provider/pages/provider-home/provider-home.page.ts` (plus components in `src/app/features/provider/components/` and services in `src/app/features/provider/services/`).
**URL:** `/provider` — already routed in `src/app/features/provider/provider.routes.ts`.
**Access:** service-provider users (venues, catering, services) — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Your offers, new booking requests, upcoming events and rating at a glance.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The first page of a service provider: how many offers are published, new booking requests, what is coming up and the rating. This is page #60 "Provider Home" of the brief (Your offers, new booking requests, upcoming events and rating at a glance.). It lives at /provider, is for admins, works with the data bookings, services, venues, catering, and is built by Wadea.

## Minimum result (what counts as "done enough")
Stat cards and the two lists with real data of the logged-in provider, plus the quick links.

## How to test it
- Log in as a provider with offers and bookings: counts match the Manage Offers page.
- A pending booking shows in "New requests" and the card is highlighted.
- A provider without a company sees the "not linked to a company" message.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Provider sidebar entry /provider
- Links to #61 My Offers, #62 Bookings, #63 Calendar, #64 Reports, #65 Profile
- Entities: bookings, services, venues, catering

## Goal
The first page of a service provider: how many offers are published, new booking requests, what is coming up and the rating.

## What to build
1. Read the provider companyId from AuthService.profile() and load services, venues, catering and bookings of that company through the repositories.
2. Show 6 stat cards (services, venues, catering published/total; new requests; coming up; rating) and two short lists (new requests, coming up).
3. Quick links to /provider/services, /bookings, /calendar, /reports, /profile.
4. All numbers come from provider-home.logic.ts (plain functions with unit tests).

## Data you use
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)
- `services` → `private repo = inject(ServicesRepository);`  from `@data/repositories/services.repository`; type `Service` from `@data/models/service.model` (owner: Sara Aldoulat; shape: `team/entities/services.json`)
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)
- `catering` → `private repo = inject(CateringRepository);`  from `@data/repositories/catering.repository`; type `CateringOffer` from `@data/models/catering-offer.model` (owner: Sara Aldoulat; shape: `team/entities/catering.json`)

## Rules specific to this page
- Loading, error and "no company yet" states through <app-data-state>.
- No role checks in the page: the route guard is already set.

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

---

# READY PROMPT — Page #61: My Offers

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "My Offers".
**File:** `src/app/features/provider/pages/provider-offers/provider-offers.page.ts` (plus components in `src/app/features/provider/components/` and services in `src/app/features/provider/services/`).
**URL:** `/provider/services` — already routed in `src/app/features/provider/provider.routes.ts`.
**Access:** service-provider users (venues, catering, services) — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Create, edit, publish and delete your services, venues, catering offers and packages. Same page as /seller/services.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
My Offers for a service provider (venues, catering, services). It is the seller page /seller/services (#45), shown inside the provider dashboard. This is page #61 "My Offers" of the brief (Create, edit, publish and delete your services, venues, catering offers and packages. Same page as /seller/services.). It lives at /provider/services, is for admins, works with the data services, venues, catering, packages, and is built by Wadea.

## Minimum result (what counts as "done enough")
The provider can add, edit and delete services, venues, catering offers and packages (the four tabs of the seller page).

## How to test it
- Add a venue: it appears in the Venues tab and in /venues when published.
- Edit a catering offer and reload: the change is saved.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Same page as /seller/services (#45) (Sara Alrjoub)
- Provider sidebar: /provider

## Goal
My Offers for a service provider (venues, catering, services). It is the seller page /seller/services (#45), shown inside the provider dashboard.

## What to build
1. Nothing to build: check that /seller/services (#45) works for a user with role provider (companyId of the provider) and report problems to Sara Alrjoub in a request file.

## Data you use
- `services` → `private repo = inject(ServicesRepository);`  from `@data/repositories/services.repository`; type `Service` from `@data/models/service.model` (owner: Sara Aldoulat; shape: `team/entities/services.json`)
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)
- `catering` → `private repo = inject(CateringRepository);`  from `@data/repositories/catering.repository`; type `CateringOffer` from `@data/models/catering-offer.model` (owner: Sara Aldoulat; shape: `team/entities/catering.json`)
- `packages` → `private repo = inject(PackagesRepository);`  from `@data/repositories/packages.repository`; type `EventPackage` from `@data/models/event-package.model` (owner: Sara Alrjoub; shape: `team/entities/packages.json`)

## Rules specific to this page
- Do NOT create a file for this page: it is the seller page of the same name, mounted under /provider by app.routes.ts (see "reuse" in team/pages.json).
- The seller page owner (Sara Alrjoub) keeps its links relative or to /provider-safe URLs; a provider reaches it from the provider sidebar.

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

---

# READY PROMPT — Page #62: Bookings

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "Bookings".
**File:** `src/app/features/provider/pages/provider-bookings/provider-bookings.page.ts` (plus components in `src/app/features/provider/components/` and services in `src/app/features/provider/services/`).
**URL:** `/provider/bookings` — already routed in `src/app/features/provider/provider.routes.ts`.
**Access:** service-provider users (venues, catering, services) — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Accept or reject booking requests for your offers. Same page as /seller/bookings.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Bookings for a service provider (venues, catering, services). It is the seller page /seller/bookings (#46), shown inside the provider dashboard. This is page #62 "Bookings" of the brief (Accept or reject booking requests for your offers. Same page as /seller/bookings.). It lives at /provider/bookings, is for admins, works with the data bookings, and is built by Wadea.

## Minimum result (what counts as "done enough")
The provider sees the booking requests for their offers and can accept or reject them.

## How to test it
- Accept a pending booking: status changes and the customer is notified.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Same page as /seller/bookings (#46) (Sara Alrjoub)
- Provider sidebar: /provider

## Goal
Bookings for a service provider (venues, catering, services). It is the seller page /seller/bookings (#46), shown inside the provider dashboard.

## What to build
1. Nothing to build: check that /seller/bookings (#46) works for a user with role provider (companyId of the provider) and report problems to Sara Alrjoub in a request file.

## Data you use
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)

## Rules specific to this page
- Do NOT create a file for this page: it is the seller page of the same name, mounted under /provider by app.routes.ts (see "reuse" in team/pages.json).
- The seller page owner (Sara Alrjoub) keeps its links relative or to /provider-safe URLs; a provider reaches it from the provider sidebar.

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

---

# READY PROMPT — Page #63: Calendar

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "Calendar".
**File:** `src/app/features/provider/pages/provider-calendar/provider-calendar.page.ts` (plus components in `src/app/features/provider/components/` and services in `src/app/features/provider/services/`).
**URL:** `/provider/calendar` — already routed in `src/app/features/provider/provider.routes.ts`.
**Access:** service-provider users (venues, catering, services) — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Block dates and see booked days. Same page as /seller/calendar.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Calendar for a service provider (venues, catering, services). It is the seller page /seller/calendar (#47), shown inside the provider dashboard. This is page #63 "Calendar" of the brief (Block dates and see booked days. Same page as /seller/calendar.). It lives at /provider/calendar, is for admins, works with the data bookings, venues, services, catering, and is built by Wadea.

## Minimum result (what counts as "done enough")
The provider sees booked days and can block dates of their offers.

## How to test it
- Block a date: customers cannot book it.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Same page as /seller/calendar (#47) (Sara Alrjoub)
- Provider sidebar: /provider

## Goal
Calendar for a service provider (venues, catering, services). It is the seller page /seller/calendar (#47), shown inside the provider dashboard.

## What to build
1. Nothing to build: check that /seller/calendar (#47) works for a user with role provider (companyId of the provider) and report problems to Sara Alrjoub in a request file.

## Data you use
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)
- `services` → `private repo = inject(ServicesRepository);`  from `@data/repositories/services.repository`; type `Service` from `@data/models/service.model` (owner: Sara Aldoulat; shape: `team/entities/services.json`)
- `catering` → `private repo = inject(CateringRepository);`  from `@data/repositories/catering.repository`; type `CateringOffer` from `@data/models/catering-offer.model` (owner: Sara Aldoulat; shape: `team/entities/catering.json`)

## Rules specific to this page
- Do NOT create a file for this page: it is the seller page of the same name, mounted under /provider by app.routes.ts (see "reuse" in team/pages.json).
- The seller page owner (Sara Alrjoub) keeps its links relative or to /provider-safe URLs; a provider reaches it from the provider sidebar.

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

---

# READY PROMPT — Page #64: Reports

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "Reports".
**File:** `src/app/features/provider/pages/provider-reports/provider-reports.page.ts` (plus components in `src/app/features/provider/components/` and services in `src/app/features/provider/services/`).
**URL:** `/provider/reports` — already routed in `src/app/features/provider/provider.routes.ts`.
**Access:** service-provider users (venues, catering, services) — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Booking income by period. Same page as /seller/reports.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Reports for a service provider (venues, catering, services). It is the seller page /seller/reports (#49), shown inside the provider dashboard. This is page #64 "Reports" of the brief (Booking income by period. Same page as /seller/reports.). It lives at /provider/reports, is for admins, works with the data bookings, and is built by Wadea.

## Minimum result (what counts as "done enough")
Booking income by period for the provider.

## How to test it
- Accepted and completed bookings appear in the totals.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Same page as /seller/reports (#49) (Sara Alrjoub)
- Provider sidebar: /provider

## Goal
Reports for a service provider (venues, catering, services). It is the seller page /seller/reports (#49), shown inside the provider dashboard.

## What to build
1. Nothing to build: check that /seller/reports (#49) works for a user with role provider (companyId of the provider) and report problems to Sara Alrjoub in a request file.

## Data you use
- `bookings` → `private repo = inject(BookingsRepository);`  from `@data/repositories/bookings.repository`; type `Booking` from `@data/models/booking.model` (owner: Sara Aldoulat; shape: `team/entities/bookings.json`)

## Rules specific to this page
- Do NOT create a file for this page: it is the seller page of the same name, mounted under /provider by app.routes.ts (see "reuse" in team/pages.json).
- The seller page owner (Sara Alrjoub) keeps its links relative or to /provider-safe URLs; a provider reaches it from the provider sidebar.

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

---

# READY PROMPT — Page #65: Profile

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "Profile".
**File:** `src/app/features/provider/pages/provider-profile/provider-profile.page.ts` (plus components in `src/app/features/provider/components/` and services in `src/app/features/provider/services/`).
**URL:** `/provider/profile` — already routed in `src/app/features/provider/provider.routes.ts`.
**Access:** service-provider users (venues, catering, services) — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Your company name, logo, contact and description. Same page as /seller/profile.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Profile for a service provider (venues, catering, services). It is the seller page /seller/profile (#50), shown inside the provider dashboard. This is page #65 "Profile" of the brief (Your company name, logo, contact and description. Same page as /seller/profile.). It lives at /provider/profile, is for admins, works with the data companies, and is built by Wadea.

## Minimum result (what counts as "done enough")
The provider edits company name, logo, contact and description.

## How to test it
- Change the description, reload: it is saved and shown on /companies/:id.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Same page as /seller/profile (#50) (Sara Alrjoub)
- Provider sidebar: /provider

## Goal
Profile for a service provider (venues, catering, services). It is the seller page /seller/profile (#50), shown inside the provider dashboard.

## What to build
1. Nothing to build: check that /seller/profile (#50) works for a user with role provider (companyId of the provider) and report problems to Sara Alrjoub in a request file.

## Data you use
- `companies` → `private repo = inject(CompaniesRepository);`  from `@data/repositories/companies.repository`; type `Company` from `@data/models/company.model` (owner: Taimaa; shape: `team/entities/companies.json`)

## Rules specific to this page
- Do NOT create a file for this page: it is the seller page of the same name, mounted under /provider by app.routes.ts (see "reuse" in team/pages.json).
- The seller page owner (Sara Alrjoub) keeps its links relative or to /provider-safe URLs; a provider reaches it from the provider sidebar.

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
