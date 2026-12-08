# READY PROMPT — Module #31: Multi-Language & Multi-Currency

> Copy everything below into your AI assistant. Owner: **Taimaa**. Read RULES.md first.

**Task:** build "Multi-Language & Multi-Currency".
**Folder:** `src/app/features/advanced/language-currency/` (page: `language-currency.page.ts`, routes: `language-currency.routes.ts`; add components/services inside this folder).
**URL:** `/modules/language-currency` — already routed (frozen app.routes.ts).
**Access:** public — anybody can open it (the route is already wired; do not add guards).
**Summary from the brief:** Language switcher (EN/AR + RTL), currency conversion and localized pricing.

Before you start: run `npm run sync` (pulls the latest dev and proves you are up to date) and create your own branch with `npm run branch -- <feature>-<task>`; never work on main or dev. If either fails, stop and fix that first.

## What this task is
The whole app switches language (RTL for Arabic) and shows prices in the chosen currency. This is module #31 "Multi-Language & Multi-Currency" (Language switcher (EN/AR + RTL), currency conversion and localized pricing.). It lives at /modules/language-currency, works with the data users, and is built by Taimaa.

## Minimum result (what counts as "done enough")
Language (EN/AR with RTL) and currency switchers working app-wide with saved choice.

## How to test it
- Switch to Arabic: document dir becomes rtl.
- Same price shows correctly in JOD and USD.
- Reload keeps the choice.
- Run `npm start`, open the URL and use the page with the sample data from the database.
- Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).
- Try every form with invalid input: nothing is sent and each field shows its error.

## Connects with
- Pipes used by every page; Wadea places the switchers in the header after a request file

## Inputs
- Language choice (en / ar)
- Currency choice (JOD, USD, EUR, SAR, AED)

## Output
The whole app switches language (RTL for Arabic) and shows prices in the chosen currency.

## What to build
1. Work inside src/app/core/i18n (your zone) and features/advanced/language-currency/.
2. TranslateService: signal `lang`, `t(key)` lookup from two plain JSON/TS dictionaries (en, ar), a `translate` pipe, and set `document.documentElement.dir/lang` when the language changes. Remember the choice in localStorage.
3. CurrencyService: signal `currency`, a small fixed exchange-rate table (base JOD, editable constants, clearly commented as mock), a `money` pipe that converts and formats with Intl.NumberFormat.
4. A LanguageSwitcher and CurrencySwitcher component (inside your module folder). Ask Wadea to place them in the header once ready (request file).
5. The module page `/modules/language-currency` shows a live preview: a sample price in every currency and a sample sentence in both languages.

## Actions the user can take
- Switch language
- Switch currency

## Data you use
- `users` → `private repo = inject(UsersRepository);`  from `@data/repositories/users.repository`; type `User` from `@data/models/user.model` (owner: Eyad; shape: `team/entities/users.json`)

## Rules specific to this module
- Use logical CSS properties so RTL works.
- No AI and no real currency API (mock rates only).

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
- AI ONLY inside your own AI feature folders (`src/app/features/ai/<slug>/`, listed in your task list) and ONLY through `AiGateway` from `@core/ai`. In every normal page use the `<app-ai-slot>` tag and nothing else: no prompts, no model calls, no `core/ai` imports and no AI keys in pages.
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
