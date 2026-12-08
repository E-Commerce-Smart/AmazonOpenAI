# Smart Event Planning & E-Commerce Marketplace

Angular 22 (standalone components) · Firebase Auth (login only) · MockAPI (all JSON data) · AI through one gateway.

> **Everyone — humans and AI agents — read [`RULES.md`](RULES.md) first.** Every file has exactly one owner; the rules, a pre-commit hook, CI and CODEOWNERS keep us at zero merge conflicts.

## Start (each teammate, once)

```powershell
npm install
npm run onboard -- <wadea|alaa|eyad|taimaa|sara-aldoulat|sara-alrjoub|raghad>   # asks 4 short questions, remembers who you are
npm run sync           # PULL FIRST: fetch + rebase on main (required before any work, every session)
npm run tasks          # your tasks
npm run task -- 7      # the ready prompt of page #7 (or a module slug, e.g. rental-advisor)
npm start              # http://localhost:4200
```

## Who does what (short)

- **Wadea**: GitHub, platform core, the **AI foundation**, rentals/checkout, AI features 6, 7, 8, 19.
- **Eyad**: authentication (Firebase, passkeys = fingerprint / Face ID, guards, Login/Register) and AI features 1, 2, 5, 9, 11, 12, 13, 17 (on Wadea's foundation).
- **Alaa**: email / SMTP (service + server function), account and admin-approval pages, contracts, collaboration, security review, AI features 4, 14, 16, 18, 20, 21.
- **Taimaa**: public site and products (normal components and CRUD) **plus three AI features: 3 Equipment Recommendation, 10 Product Image Enhancer, 15 Visual Product Search** (only in their own folders, only through `AiGateway`). No auth/security, no email.
- **Sara Aldoulat, Sara Alrjoub, Raghad**: normal components and CRUD only. No AI, no auth/security, no email. Where a page needs AI they place `<app-ai-slot feature="..." />` and stop (RULES §15).

## Daily commands

| Command | What it does |
|---|---|
| `npm run branch -- <feature>-<task>` | create your own branch `<you>/<feature>-<task>` from the latest main (never work or push on `main`) |
| `npm run sync` | pull first: fetch + rebase on `origin/main`, proves you are up to date (rule 1.1) |
| `npm run tasks` / `npm run task -- <no\|slug>` | list your tasks / print one ready prompt |
| `npm run zone` | prints the files/folders you own |
| `npm run who -- <path>` | who owns this path? |
| `npm run verify` | the finish checklist before a push: freshness, ownership, generated files, conflict scan, build, tests |
| `npm run check` | verifies your changes stay inside your zone (also runs on commit and in CI) |
| `npm run gen` | regenerates models, repositories, `mock-data/`, rules copies, task prompts, blueprint data from `team/*.json` |
| `npm run blueprint` | opens the flow + data-shape website (docs/blueprint) |
| `npm run build` / `npm test` | build and unit tests |

## Layout

```
src/app/
  app.routes.ts        FROZEN – every page/module is pre-wired and lazy-loaded
  core/                ai (Wadea, foundation) · auth (Eyad) · email (Alaa) · i18n (Taimaa) · rental-engine, data-access, validation (Wadea)
  data/                GENERATED typed models + repositories (one pair per MockAPI collection)
  shared/              layouts, shared UI kit (`@shared/ui`, see shared/README.md), ai-slot (Wadea)
  features/<feature>/  one owner per folder: pages/, components/, services/, <feature>.routes.ts
  features/ai/<slug>/  21 AI features (Wadea, Alaa, Eyad), each with TASK.md
  features/advanced/   10 platform modules (RFQ, contracts, notifications, ...)
team/                  members, features, pages, modules, zones, flows + entities/*.json (data shapes) + prompts/*.json (ready prompts) + profiles/*.json (onboarding)
mock-data/             sample JSON per collection (import into MockAPI)
docs/blueprint/        the visual website: flows, architecture, data shapes, pages, team
scripts/               ownership checker, generator, scaffold
```

## Setup TODO for Wadea (tech lead)

1. `git init`, push to GitHub, enable branch protection on `main` (require PR + the `CI` check + CODEOWNERS review).
2. Each member runs `npm run onboard` and commits their profile (their GitHub username goes into `.github/CODEOWNERS` on the next `npm run gen`). Branch protection must include "require branches to be up to date before merging".
3. Create the Firebase project and the MockAPI project; put their values in `src/environments/environment.ts` (MockAPI's free plan allows very few resources — you may need the paid plan).
4. Create one MockAPI resource per file in `mock-data/`.
5. Do the foundation tasks first (`docs/FOUNDATION-TASKS.md`): github-setup, project-setup, ai-foundation, shared-ui-kit. Eyad: auth-foundation. Alaa: smtp-email, security-review.
