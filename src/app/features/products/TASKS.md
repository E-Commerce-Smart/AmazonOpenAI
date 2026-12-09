# TASKS — Product marketplace

**Owner: Taimaa** (`taimaa`) · pages #6, #7, #8, #9, #10

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #6: Products Listing

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build the page "Products Listing".
**File:** `src/app/features/products/pages/products-listing/products-listing.page.ts` (plus components in `src/app/features/products/components/` and services in `src/app/features/products/services/`).
**URL:** `/products` — already routed in `src/app/features/products/products.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Product grid with filters (category, price, location, sale/rent, rating, date).

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The main catalog page with powerful filters. This is page #6 "Products Listing" of the brief (Product grid with filters (category, price, location, sale/rent, rating, date).). It lives at /products, is for everybody, works with the data products, categories, companies, and is built by Taimaa.

## Minimum result (what counts as "done enough")
Filterable, sortable, paginated product grid with product-card component, add to wishlist and compare.

## How to test it
- Set category + price range: grid and URL query params update; reload keeps the filters.
- Add 5 items to compare: the 5th is refused with a message.
- Click the heart while logged out: you are sent to /auth/login.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Card -> #7 Product Details
- Heart -> favorites -> #9 Wishlist
- Compare -> #8 Compare Products (shared ComparisonService in your folder)
- AI slots -> /ai/visual-search and /ai/equipment-recommendation (Eyad)

## Goal
The main catalog page with powerful filters.

## What to build
1. Left filter panel (top on mobile): category, min/max price, location (city), offer type (sale / rent / both), minimum rating, newest first. Filters live in query params so the URL can be shared.
2. Product grid using product-card.component (image, name, company name from the snapshot, price, rent price per day, rating, buttons Add to wishlist and Compare).
3. Sorting: price low/high, rating, newest. Pagination 12 per page.
4. Add to wishlist -> FavoritesRepository (only if logged in, otherwise route to /auth/login). Compare -> keep up to 4 ids in a small ComparisonService in features/products/services (localStorage).

## Data you use
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `categories` → `private repo = inject(CategoriesRepository);`  from `@data/repositories/categories.repository`; type `Category` from `@data/models/category.model` (owner: Taimaa; shape: `team/entities/categories.json`)
- `companies` → `private repo = inject(CompaniesRepository);`  from `@data/repositories/companies.repository`; type `Company` from `@data/models/company.model` (owner: Taimaa; shape: `team/entities/companies.json`)

## Rules specific to this page
- Filtering and sorting happen on the client over the loaded list unless the list is huge.
- Loading, empty and error states for the grid.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="visual-search" label="Search by photo" />` — place: A small button next to the search box. (the feature "AI Visual Product Search" is built by Taimaa).
- `<app-ai-slot feature="equipment-recommendation" label="Help me choose equipment" />` — place: A banner above the grid. (the feature "AI Equipment Recommendation" is built by Taimaa).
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

# READY PROMPT — Page #7: Product Details

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build the page "Product Details".
**File:** `src/app/features/products/pages/product-details/product-details.page.ts` (plus components in `src/app/features/products/components/` and services in `src/app/features/products/services/`).
**URL:** `/products/:id` — already routed in `src/app/features/products/products.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Gallery, price, rental calculator + availability, reviews, social comments, similar products.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Everything about one product, including renting it and discussing it. This is page #7 "Product Details" of the brief (Gallery, price, rental calculator + availability, reviews, social comments, similar products.). It lives at /products/:id, is for everybody, works with the data products, reviews, comments, reactions, favorites, rentals, and is built by Taimaa.

## Minimum result (what counts as "done enough")
Gallery, price, buy box and rental box (days + total from the rental engine), reviews and comments list.

## How to test it
- Choose dates 20 -> 23 Dec, quantity 2: the page shows 3 days and the total from the engine (unit test the glue code).
- End date before start date: error, button disabled.
- Post a comment, reply to it, like it; delete only your own comment.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Add to cart -> #30 Shopping Cart (Wadea)
- Rent now -> #11 Rental Details (Wadea) with dates as query params
- Heart -> #9 Wishlist
- AI slot -> /ai/rental-advisor (Wadea)

## Goal
Everything about one product, including renting it and discussing it.

## What to build
1. Gallery (main image + thumbnails), name, company link, price, rent price/day, stock, description, specs table.
2. Buy box: quantity (1..available) + Add to cart (CartsRepository via a small CartService inside features/products/services; ask Wadea if the cart shape is unclear).
3. Rental box: start date, end date, quantity -> show days and total using the rental engine from @core/rental-engine (import and call, never copy the maths). Button 'Rent now' goes to /rentals/details/<productId> with the dates as query params.
4. Availability line from the rental engine (available quantity for the chosen dates).
5. Reviews: average, list, and a form to add a review (rating 1-5, text min 10) for logged-in users.
6. Social comments: comments with replies (parentId) and reactions (like) using `comments` and `reactions`; a user can delete only their own comment.
7. Similar products: 4 other products from the same category.

## Data you use
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `reviews` → `private repo = inject(ReviewsRepository);`  from `@data/repositories/reviews.repository`; type `Review` from `@data/models/review.model` (owner: Taimaa; shape: `team/entities/reviews.json`)
- `comments` → `private repo = inject(CommentsRepository);`  from `@data/repositories/comments.repository`; type `Comment` from `@data/models/comment.model` (owner: Taimaa; shape: `team/entities/comments.json`)
- `reactions` → `private repo = inject(ReactionsRepository);`  from `@data/repositories/reactions.repository`; type `Reaction` from `@data/models/reaction.model` (owner: Taimaa; shape: `team/entities/reactions.json`)
- `favorites` → `private repo = inject(FavoritesRepository);`  from `@data/repositories/favorites.repository`; type `Favorite` from `@data/models/favorite.model` (owner: Taimaa; shape: `team/entities/favorites.json`)
- `rentals` → `private repo = inject(RentalsRepository);`  from `@data/repositories/rentals.repository`; type `Rental` from `@data/models/rental.model` (owner: Wadea; shape: `team/entities/rentals.json`)

## Rules specific to this page
- Quantity can never be below 1 or above what is available. End date must be after start date.
- Show the right button for each state: not logged in -> 'Log in to rent'.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="rental-advisor" label="Should I buy or rent?" />` — place: Under the price block. (the feature "AI Rental Advisor" is built by Wadea).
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

# READY PROMPT — Page #8: Compare Products

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build the page "Compare Products".
**File:** `src/app/features/products/pages/compare-products/compare-products.page.ts` (plus components in `src/app/features/products/components/` and services in `src/app/features/products/services/`).
**URL:** `/products/compare` — already routed in `src/app/features/products/products.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Side-by-side comparison.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Compare up to 4 products side by side. This is page #8 "Compare Products" of the brief (Side-by-side comparison.). It lives at /products/compare, is for everybody, works with the data products, and is built by Taimaa.

## Minimum result (what counts as "done enough")
Table comparing up to 4 selected products with best price / rating highlighted.

## How to test it
- Select 2 products in the listing then open /products/compare: both appear.
- Remove one: the table updates; clear all: empty state shows.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Selection comes from #6 / #7 via ComparisonService
- Add to cart -> #30
- AI slot -> /ai/offer-comparison (Alaa)

## Goal
Compare up to 4 products side by side.

## What to build
1. Read the selected ids from ComparisonService (localStorage) and load those products.
2. Table: first column = attribute names (price, rent/day, rating, company, specs keys...), then one column per product. Highlight the best price and best rating cell.
3. Buttons: remove a product, clear all, add to cart, view details.
4. Empty state: 'Pick products from the catalog to compare' with a link.

## Data you use
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)

## Rules specific to this page
- Maximum 4 products; show a message when the user tries to add a fifth.

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="offer-comparison" label="Which one is the best for me?" />` — place: A card under the table. (the feature "AI Smart Offer Comparison" is built by Alaa).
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

# READY PROMPT — Page #9: Wishlist

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build the page "Wishlist".
**File:** `src/app/features/products/pages/wishlist/wishlist.page.ts` (plus components in `src/app/features/products/components/` and services in `src/app/features/products/services/`).
**URL:** `/products/wishlist` — already routed in `src/app/features/products/products.routes.ts`.
**Access:** logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().
**Summary from the brief:** Saved products and services.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The user's saved products and services. This is page #9 "Wishlist" of the brief (Saved products and services.). It lives at /products/wishlist, is for logged-in users, works with the data favorites, products, services, and is built by Taimaa.

## Minimum result (what counts as "done enough")
Two tabs (products, services) listing the user's favorites with remove and add-to-cart.

## How to test it
- Add a favorite on the product page: it appears here.
- Remove it: the card disappears and the favorite record is deleted.
- Log in as another user: you see only their favorites.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Favorites are created in #6 / #7 / #17
- Add to cart -> #30 Shopping Cart

## Goal
The user's saved products and services.

## What to build
1. Load the user's `favorites` (by userId from AuthService.profile()), then the products/services they point to.
2. Two tabs: Products | Services. Cards with a remove (heart) button and Add to cart / View buttons.
3. Removing deletes the favorite record and updates the screen immediately.

## Data you use
- `favorites` → `private repo = inject(FavoritesRepository);`  from `@data/repositories/favorites.repository`; type `Favorite` from `@data/models/favorite.model` (owner: Taimaa; shape: `team/entities/favorites.json`)
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `services` → `private repo = inject(ServicesRepository);`  from `@data/repositories/services.repository`; type `Service` from `@data/models/service.model` (owner: Sara Aldoulat; shape: `team/entities/services.json`)

## Rules specific to this page
- Page is protected by the route guard already (do not add auth logic).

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

# READY PROMPT — Page #10: Advanced Search

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build the page "Advanced Search".
**File:** `src/app/features/products/pages/advanced-search/advanced-search.page.ts` (plus components in `src/app/features/products/components/` and services in `src/app/features/products/services/`).
**URL:** `/products/search` — already routed in `src/app/features/products/products.routes.ts`.
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Cross-collection search with filters and sorting.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
One search across products, services, companies, venues and catering. This is page #10 "Advanced Search" of the brief (Cross-collection search with filters and sorting.). It lives at /products/search, is for everybody, works with the data products, services, companies, venues, catering, and is built by Taimaa.

## Minimum result (what counts as "done enough")
One search box + type filters returning grouped results from 5 collections.

## How to test it
- Search 'chair' with only Products ticked: only products come back, with a count.
- Open /products/search?q=light directly: the query is prefilled and results shown.
- Type fast: only one request wave after 300 ms.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Header/home search box opens this page
- Results link to #7, #17, #21, #24, #5 detail pages
- AI slot -> /ai/shopping-assistant

## Goal
One search across products, services, companies, venues and catering.

## What to build
1. Search input + type checkboxes (Products, Services, Companies, Venues, Catering) + price range + city + sort.
2. Run the repositories in parallel (forkJoin), filter on the client by text (name, description, tags), then show grouped results with counts per group.
3. Read q from the query string so the header search box can open this page.
4. Highlight nothing fancy: plain list cards with a type badge.

## Data you use
- `products` → `private repo = inject(ProductsRepository);`  from `@data/repositories/products.repository`; type `Product` from `@data/models/product.model` (owner: Taimaa; shape: `team/entities/products.json`)
- `services` → `private repo = inject(ServicesRepository);`  from `@data/repositories/services.repository`; type `Service` from `@data/models/service.model` (owner: Sara Aldoulat; shape: `team/entities/services.json`)
- `companies` → `private repo = inject(CompaniesRepository);`  from `@data/repositories/companies.repository`; type `Company` from `@data/models/company.model` (owner: Taimaa; shape: `team/entities/companies.json`)
- `venues` → `private repo = inject(VenuesRepository);`  from `@data/repositories/venues.repository`; type `Venue` from `@data/models/venue.model` (owner: Sara Aldoulat; shape: `team/entities/venues.json`)
- `catering` → `private repo = inject(CateringRepository);`  from `@data/repositories/catering.repository`; type `CateringOffer` from `@data/models/catering-offer.model` (owner: Sara Aldoulat; shape: `team/entities/catering.json`)

## Rules specific to this page
- Debounce typing by 300 ms (setTimeout or rxjs debounceTime).
- Empty query shows suggestions (popular categories).

## AI part
Add this to the template and import `AiSlot` from `@shared/ai-slot/ai-slot`:
- `<app-ai-slot feature="shopping-assistant" label="Describe what you want in your own words" />` — place: A line under the search box. (the feature "AI Shopping Assistant" is built by Wadea).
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
