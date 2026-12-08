# TASKS — Public pages

**Owner: Taimaa** (`taimaa`) · pages #1, #2, #3

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #1: Home Page

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build the page "Home Page".
**File:** `src/app/features/public/pages/home/home.page.ts` (plus components in `src/app/features/public/components/` and services in `src/app/features/public/services/`).
**URL:** `/` — already routed in `src/app/features/public/public.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Navbar, global search, categories, featured products/companies, offers, AI section.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The landing page. A visitor must understand the platform in 5 seconds and reach products, services, venues or the event planner in one click. This is page #1 "Home Page" of the brief (Navbar, global search, categories, featured products/companies, offers, AI section.). It lives at /, is for everybody, works with the data categories, products, companies, siteContent, packages, reviews, and is built by Taimaa.

## Minimum result (what counts as "done enough")
Hero + search box, category chips, 8 featured products, 6 featured companies and the AI slot render from real the database data; every block has loading/empty/error states.

## How to test it
- Open / : all blocks fill with data; search 'chair' goes to /products/search?q=chair.
- Stop the network or give a wrong databaseURL: each block shows its error message, the page does not crash.
- Click a category chip: the product list opens already filtered.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Search box -> #10 Advanced Search (Taimaa)
- Category chip / product card -> #6 Products Listing, #7 Product Details
- Company card -> #5 Company Profile
- AI slot -> /ai/shopping-assistant (Wadea)

## Goal
The landing page. A visitor must understand the platform in 5 seconds and reach products, services, venues or the event planner in one click.

## What to build
1. Hero section: headline, one-line promise, a search box (submits to /products/search?q=...) and 3 buttons: Shop, Rent, Plan an event.
2. Categories strip: list `categories` (CategoriesRepository.list()) as icon + name chips linking to /products?category=<id>.
3. Featured products: first 8 `products` sorted by rating, shown with the same product card used in the listing page (build the card once in features/products/components/product-card.component.ts and reuse it).
4. Featured companies: first 6 `companies` as small cards linking to /companies/<id>.
5. Offers/packages block: `packages` that are published, with title, price and a button to the company profile.
6. Customer reviews block: latest 3 `reviews` (rating stars + text + author name).
7. Static texts (hero text, footer promises) come from the `siteContent` collection by `key`, never hard-coded.

## Data you use
- `categories` → `private repo = inject(CategoriesRepository);`  from `@data/repositories/categories.repository`; type `Category` from `@data/models/category.model` (owner: Taimaa; shape: `team/entities/categories.json`)
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `companies` → `private repo = inject(CompaniesRepository);`  from `@data/repositories/companies.repository`; type `Company` from `@data/models/company.model` (owner: Taimaa; shape: `team/entities/companies.json`)
- `siteContent` → `private repo = inject(SiteContentRepository);`  from `@data/repositories/site-content.repository`; type `SiteContent` from `@data/models/site-content.model` (owner: Taimaa; shape: `team/entities/siteContent.json`)
- `packages` → `private repo = inject(PackagesRepository);`  from `@data/repositories/packages.repository`; type `EventPackage` from `@data/models/event-package.model` (owner: Sara Alrjoub; shape: `team/entities/packages.json`)
- `reviews` → `private repo = inject(ReviewsRepository);`  from `@data/repositories/reviews.repository`; type `Review` from `@data/models/review.model` (owner: Taimaa; shape: `team/entities/reviews.json`)

## Rules specific to this page
- Every block has its own loading skeleton, empty message and error message; one failing block must not break the page.
- No logic about who is logged in beyond showing the header (the layout does that).

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="shopping-assistant" label="Tell us what you need and let AI find it" />` — place: A highlighted section under the hero (title + short text + the slot button). (the feature "AI Shopping Assistant" is built by Wadea).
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
- AI ONLY inside your own AI feature folders (`src/app/features/ai/<slug>/`, listed in your task list) and ONLY through `AiGateway` from `@core/ai`. In every normal page use the `<app-ai-slot>` tag and nothing else: no prompts, no model calls, no `core/ai` imports and no AI keys in pages.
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

# READY PROMPT — Page #2: About Us

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build the page "About Us".
**File:** `src/app/features/public/pages/about/about.page.ts` (plus components in `src/app/features/public/components/` and services in `src/app/features/public/services/`).
**URL:** `/about` — already routed in `src/app/features/public/public.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Platform overview, goals, user types, role of AI.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Explain the platform: what it is, who it serves, how renting and booking work. This is page #2 "About Us" of the brief (Platform overview, goals, user types, role of AI.). It lives at /about, is for everybody, works with the data siteContent, and is built by Taimaa.

## Minimum result (what counts as "done enough")
Static sections rendered from siteContent with friendly defaults when a key is missing.

## How to test it
- Open /about: all 4 sections show text.
- Delete one siteContent key in the database: the default text appears instead of an empty block.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Texts come from siteContent (you own it)
- Linked from the footer of the public layout (Wadea)

## Goal
Explain the platform: what it is, who it serves, how renting and booking work.

## What to build
1. Sections: Our goal, Who is it for (customers, companies, service providers), How it works (4 numbered steps), What AI does for you (static text only).
2. Read the texts from `siteContent` (keys: about.goal, about.users, about.how, about.ai). If a key is missing show a friendly default text.
3. Plain responsive layout with the design tokens; no forms.

## Data you use
- `siteContent` → `private repo = inject(SiteContentRepository);`  from `@data/repositories/site-content.repository`; type `SiteContent` from `@data/models/site-content.model` (owner: Taimaa; shape: `team/entities/siteContent.json`)

## Rules specific to this page
- The 'What AI does' section is static text only. Do not call any AI.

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
- AI ONLY inside your own AI feature folders (`src/app/features/ai/<slug>/`, listed in your task list) and ONLY through `AiGateway` from `@core/ai`. In every normal page use the `<app-ai-slot>` tag and nothing else: no prompts, no model calls, no `core/ai` imports and no AI keys in pages.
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

# READY PROMPT — Page #3: Contact Us

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build the page "Contact Us".
**File:** `src/app/features/public/pages/contact/contact.page.ts` (plus components in `src/app/features/public/components/` and services in `src/app/features/public/services/`).
**URL:** `/contact` — already routed in `src/app/features/public/public.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Contact form (validated) + FAQs.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Let a visitor send us a message and read the FAQ. This is page #3 "Contact Us" of the brief (Contact form (validated) + FAQs.). It lives at /contact, is for everybody, works with the data contactMessages, siteContent, and is built by Taimaa.

## Minimum result (what counts as "done enough")
A validated form that saves a contactMessages record and shows success; FAQ accordion works.

## How to test it
- Submit an empty form: errors under every field and no request is sent.
- Submit valid data: a new record with status 'new' appears in the database and the form resets.
- Unit test the validators with invalid email / short message.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Saves to contactMessages (read later by admin reports)
- May call EmailService 'contact-reply' once Alaa's email task exists (optional, only if it is ready)
- AI slot -> /ai/customer-support (Alaa)

## Goal
Let a visitor send us a message and read the FAQ.

## What to build
1. Reactive form: name (required, min 2), email (email validator from @core/validation), subject (required), message (required, min 10, max 1000). Show an error under each field after it is touched.
2. On submit: ContactMessagesRepository.create({...status: 'new'}), then show a success message and reset the form. Disable the button while sending and show a failure message if the request fails.
3. FAQ list from `siteContent` (key prefix faq.), built as an accordion with plain @for + a toggle signal.
4. Email (optional, only if `EmailService` from `@core/email/email.service` exists in your copy): after the action succeeds call `this.email.send({ to, template: 'contact-reply', data: {...} })` and do NOT block the page on it; if it fails just log it. You never write email text or SMTP code (Alaa's job). Use it only when an admin replies; the visitor-facing form itself sends nothing.

## Data you use
- `contactMessages` → `private repo = inject(ContactMessagesRepository);`  from `@data/repositories/contact-messages.repository`; type `ContactMessage` from `@data/models/contact-message.model` (owner: Taimaa; shape: `team/entities/contactMessages.json`)
- `siteContent` → `private repo = inject(SiteContentRepository);`  from `@data/repositories/site-content.repository`; type `SiteContent` from `@data/models/site-content.model` (owner: Taimaa; shape: `team/entities/siteContent.json`)

## Rules specific to this page
- Validation on every field; never submit an invalid form.
- Never send the form to anything but the repository.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="customer-support" label="Ask our AI assistant" />` — place: A card next to the form saying 'Need a quick answer? Ask our assistant'. (the feature "AI Customer Support" is built by Alaa).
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
- AI ONLY inside your own AI feature folders (`src/app/features/ai/<slug>/`, listed in your task list) and ONLY through `AiGateway` from `@core/ai`. In every normal page use the `<app-ai-slot>` tag and nothing else: no prompts, no model calls, no `core/ai` imports and no AI keys in pages.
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
