# Design system (owner: Wadea)

One look for every page. It comes from the **UI/UX Design System board** (Deep Mauve, Dark Plum, Champagne Gold, Warm Ivory).
Do not copy hex colours into your page: use the CSS variables below, then your page follows the palette (and dark mode) for free.

## Colours (`src/styles/_tokens.scss`)
| Use | Variable | Light value |
|---|---|---|
| Page background | `--c-bg` | Warm Ivory `#faf5ee` |
| Cards, inputs | `--c-surface` | `#fffcf8` |
| Quiet panels, table header | `--c-surface-2` | Ivory Shade `#f1e8de` |
| Text | `--c-text` | Dark Plum `#241b24` |
| Secondary text | `--c-muted` | `#7a5e6b` |
| Headings (brand colour) | `--c-heading` | Deep Mauve `#60344e` |
| Borders | `--c-border` | `#d8c5cf` |
| Primary button, links, active item | `--c-accent` (+ `--c-on-accent` for the text on it) | Deep Mauve `#60344e` |
| Hover / selected wash | `--c-accent-soft` | `#f3e6ec` |
| Mauve tint | `--c-accent-tint` | `#c9a7b7` |
| Highlight, call-to-action on dark | `--c-gold` (+ `--c-on-gold`) | Champagne Gold `#f4be82` |
| Status | `--c-success`, `--c-warning`, `--c-danger`, `--c-star` | |

Shape: `--radius` (inputs, buttons), `--radius-lg` (cards), `--radius-pill`, `--shadow`. Spacing: `--space-1` … `--space-5`.

## Type
Headings: `--font-heading` (Libre Baskerville; Noto Serif Arabic for Arabic), set globally on `h1`–`h3`.
Text and buttons: `--font` (Manrope; Noto Sans Arabic). The heading **colour** is not global: write `color: var(--c-heading)` in your component.

## Buttons (global, `src/styles.scss`)
`<button>` = outline (mauve border). `class="primary"` = filled mauve. `class="accent"` = champagne gold. `class="danger"` = red.

## Cards
`background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius-lg); box-shadow: var(--shadow);`

## Shell
The navbar, footer and the dashboard sidebar are always Dark Plum with Warm Ivory text and a Champagne Gold edge (in light and dark mode).
They live in `src/app/shared/layouts/` (Wadea). Ask for changes with a request file.
- **Navbar:** a floating glass pill. It floats over the hero on the home page and gets more solid when the page scrolls.
- **Footer:** the stacked VELORA logo, link columns, and the social icons. An icon shows only when its address is filled in `src/app/shared/layouts/social-links.ts`.
- **Dashboard sidebar:** a floating rounded sidebar (company, provider and admin). It collapses to an icon rail (the choice is kept on the device) and is a drawer on a phone.

## The VELORA logo
Never type the name as plain text and never draw your own V. Use the one component:
`<app-velora-logo variant="horizontal|stacked|monogram" tone="dark|light" size="navbar|mobile|footer|sidebar|rail" />`
- `tone="dark"` = for a dark background (ivory letters). `tone="light"` = for a light background (plum letters).
- Import it from `@shared/ui`. The pictures are in `public/brand/` (transparent WebP cut from the official logo).
- If a link already says "VELORA home", add `[decorative]="true"` so a screen reader does not read the name twice.

## Dark mode
The site is **light by default** and does NOT follow the device any more (the redesigned pages are built on the light ivory board, and following the device made them half dark, half light). Dark mode is opt-in: `data-theme="dark"` on `<html>` (the `/ui-kit` page has the switch).
If your page has its own `@media (prefers-color-scheme: dark)` with its own colours, replace them with the variables above.

## Checklist for a page owner
- No hex colours in your SCSS: only `var(--c-…)`.
- Cards use `--radius-lg` and `--shadow`; buttons use the global classes.
- Look at the page in light and in dark mode, and in Arabic (RTL) with the `/ui-kit` switches.
