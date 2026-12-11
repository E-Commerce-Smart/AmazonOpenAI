# Design layer hand-over: you apply the VELORA design to the whole site

- **From:** `wadea`
- **To:** `eyad`
- **Files you need changed:** none by me. Your own zone grows, see below.
- **Status:** open (Wadea closes it by removing the zone from `team/zones.json`; delete this file then)
- **Blocking?** no

## What changed

`team/zones.json` has a new zone, **"Design layer (temporary: VELORA redesign)"**, owner **you**. It beats the feature folders (it has `priority: 50`), so for exactly these paths you are the owner and `npm run who -- <path>` says Eyad:

| Paths | What it is |
|---|---|
| `src/styles/**`, `src/styles.scss`, `src/index.html`, `public/**` | tokens, global styles, page shell, brand images |
| `src/app/shared/ui/**`, `ui-demo/**`, `layouts/**`, `not-found/**`, `ai-slot/**` | the shared UI kit and the three layouts |
| `src/app/features/**/*.page.ts`, `*.component.ts` and their `*.page.spec.ts`, `*.component.spec.ts` | the pages and components of EVERY feature (most keep their template and styles inside the `.ts`) |
| `src/app/features/**/*.scss`, `*.html` | separate style and template files |

## What stays with the others (still blocked for you)

Services (`*.service.ts`), logic (`*.logic.ts`, `*.data.ts`), routes (`*.routes.ts` and `app.routes.ts`), AI prompts (`*.prompt.ts`), `shared/guards`, `shared/delivery`, `core/**` (except your own auth and stripe), `data/**`, `functions/**`, `src/environments/**`, `database.rules.json`, `team/**`, `scripts/**`, `.github/**`, `.githooks/**`, `package.json`, `angular.json`, the generated files, and every `AGENTS.md` / `CLAUDE.md` / `TASKS.md`. For any of these: request file to the owner, as always. The hooks enforce this.

## Conditions (please keep them)

1. **Design only.** Do not change data loading, service calls, validation, routing, guards, payment, email or AI behaviour inside a page. The `.ts` is yours for the template, the styles and small view state (a selected tab, a toggle).
2. **Never rename or remove an `input()`, `output()` or `selector` of a shared component.** About 150 files import `@shared/ui`. Add new inputs with a default; change looks freely.
3. **Keep every loading, empty and error state** (`<app-data-state>`), the i18n keys, the RTL support and the existing tests. Update a page spec only when the visible text or structure really changed.
4. **Small PRs**, one per area (tokens and shared kit first, then layouts, then one feature at a time). `npm run verify` before every push. No `--no-verify`, no force-push.
5. **Before you restyle a feature folder:** `git fetch` and look at `git branch -r --no-merged origin/dev`. If its owner has an open branch that touches the same files, wait or tell them. Everybody has been told to push or merge pending page work first.
6. **Tokens:** add the missing tokens from `DESIGN-SPEC.md` section 1 to `src/styles/_tokens.scss`, light and dark. Use CSS variables in components, no raw hex values.
7. **Temporary.** When the redesign is merged, Wadea removes the zone and the folders go back to their owners. If you finish an area early, say so and I can hand it back sooner.

## Your prompt (paste into your AI assistant)

Unzip `velora-design (1).zip` next to the repo so you have `../velora-design/`, then paste:

```text
You are working for Eyad (team member key: eyad) in the VELORA Smart Event Platform repo. Run `npm run begin` first and do every step marked with an arrow, then `npm run sync`, then create your own branch. Read RULES.md completely: the zone table in section 4 now has a TEMPORARY zone "Design layer (temporary: VELORA redesign)" owned by eyad. For exactly those paths I am the owner. For every other file I am not: write a request file in team/requests/ instead of editing it. Run `npm run who -- <path>` before touching a file.

Read ../velora-design/DESIGN-SPEC.md fully, then look at the mockups in ../velora-design/pages/*.html and the classes in ../velora-design/design-reference.css. Read team/requests/2026-12-11__wadea__to__eyad__design-layer-zone.md and follow its conditions: design only, never rename or remove inputs/outputs/selectors of shared components, keep data loading, services, validation, routing, guards, payment, email and AI behaviour, keep the loading/empty/error states, the i18n keys and the tests, small PRs.

Order of work (one branch and one PR per step, each under about 400 changed lines where possible):
1. Tokens in src/styles/_tokens.scss (light and dark) from DESIGN-SPEC.md section 1.
2. Shared UI kit visuals (status-badge, stepper, page-header, pagination, data-table, rating-stars, empty/error/loading states, form-field), as in DESIGN-SPEC.md section 2.
3. Public layout (utility bar, header, footer) and dashboard layout (sidebar, top bar), as in pages/10-home.html and pages/40-dashboard-home.html.
4. Then the pages, one feature folder per PR, in the order of DESIGN-SPEC.md section 3: public, products, companies, services, venues, catering, rentals, shop, account, events, seller, admin, provider, dashboard, ai-hub, then the 21 AI tools (they share the AI workspace template), then advanced modules.
Before each feature folder: `git fetch`, check `git branch -r --no-merged origin/dev` for open work of that folder's owner on the same files; if there is some, do that folder last.

Check each page at 1440px and 390px, in English and Arabic (RTL, logical CSS properties), compare it with its mockup, then run `npm run verify` and the finish checklist (RULES.md section 18). Report in my language: the pages restyled, the files changed, the request files created and for whom, and anything that still differs from the design.
```
