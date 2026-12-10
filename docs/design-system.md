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

## Dark mode
Follows the device. Force it with `data-theme="dark"` or `"light"` on `<html>` (the `/ui-kit` page has the switch).
If your page has its own `@media (prefers-color-scheme: dark)` with its own colours, replace them with the variables above.

## Checklist for a page owner
- No hex colours in your SCSS: only `var(--c-…)`.
- Cards use `--radius-lg` and `--shadow`; buttons use the global classes.
- Look at the page in light and in dark mode, and in Arabic (RTL) with the `/ui-kit` switches.
