# TASKS — Admin: reviews & comments

**Owner: Wadea** (`wadea`) · pages #68

> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with `npm run task -- <page number>`.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

# READY PROMPT — Page #68: Reviews & Comments

> Copy everything below into your AI assistant. Owner: **Wadea**. Read RULES.md first.

**Task:** build the page "Reviews & Comments".
**File:** `src/app/features/admin-moderation/pages/moderate-feedback/moderate-feedback.page.ts` (plus components in `src/app/features/admin-moderation/components/` and services in `src/app/features/admin-moderation/services/`).
**URL:** `/admin/moderation` — already routed in `src/app/features/admin-moderation/admin-moderation.routes.ts`.
**Access:** admins — the route guard is ALREADY set; never write role checks yourself.
**Summary from the brief:** Admins see every review and comment, filter them (visible, flagged, hidden) and hide or restore one. Nothing is deleted, so a hidden item can always be restored.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
Admins keep the public feedback clean: they see every review and comment in one list and hide or restore any of them. This is page #68 "Reviews & Comments" of the brief (Admins see every review and comment, filter them (visible, flagged, hidden) and hide or restore one. Nothing is deleted, so a hidden item can always be restored.). It lives at /admin/moderation, is for admins, works with the data reviews, comments, and is built by Wadea.

## Minimum result (what counts as "done enough")
A page at /admin/moderation that lists all reviews and comments with their status and lets an admin hide or restore each one.

## How to test it
- Log in as an admin and open /admin/moderation: reviews and comments show, flagged ones first.
- Hide a product review: it disappears from that product's page; press Restore: it is back.
- Filter by 'Hidden' and by 'Comments': only those rows stay. A search with no match shows the empty state.
- Log in as a customer and open /admin/moderation: you are sent away (admin only).
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Admin menu: the "Reviews & Comments" link
- Product, service, venue, catering and company pages show only visible feedback
- Customers manage their own reviews in My Reviews (page 40)

## Goal
Admins keep the public feedback clean: they see every review and comment in one list and hide or restore any of them.

## What to build
1. Load reviews (ReviewsRepository) and comments (CommentsRepository) and show them in one table: kind (review / comment / reply), author, what it is about (link to the product, service, venue, catering offer or company), text, rating, date, status.
2. Filters: kind, status (visible, flagged, hidden) and a text search. Flagged items come first.
3. Hide = status 'hidden', Restore = status 'visible'. Ask for confirmation before hiding. Only the status changes; nothing is deleted.
4. The mapping, filters and sorting live in moderation.logic.ts (plain functions with unit tests).

## Data you use
- `reviews` → `private repo = inject(ReviewsRepository);`  from `@data/repositories/reviews.repository`; type `Review` from `@data/models/review.model` (owner: Taimaa; shape: `team/entities/reviews.json`)
- `comments` → `private repo = inject(CommentsRepository);`  from `@data/repositories/comments.repository`; type `Comment` from `@data/models/comment.model` (owner: Taimaa; shape: `team/entities/comments.json`)

## Rules specific to this page
- Never delete a review or a comment here: hiding must always be reversible.
- Pages that show feedback already skip rows whose status is not 'visible'.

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
