# Change request

- **From:** eyad
- **To (owner of the file):** wadea
- **Files you need changed:** `docs/design-system.md`
- **What and why:** the VELORA design-layer work (branch `eyad/design-foundation`) changes the tokens, the fonts and the shared kit. The guide still describes the old values (Libre Baskerville / Manrope, `--space-1` to `--space-5`, `--radius .7rem`). Please update it so page owners follow the new rules.
- **Exact change wanted:**
  - Fonts: headings `Fraunces`, text `Manrope` (Arabic fallbacks unchanged).
  - New tokens: `--radius-sm|--radius|--radius-lg|--radius-xl`, `--shadow-sm|--shadow|--shadow-lg`, `--fs-xs` to `--fs-4xl`, `--container`, `--container-narrow`, `--space-6`, `--c-plum`, `--c-eyebrow`, `--c-media-bg`, `--c-gold-hover`, `--c-success-soft|--c-warning-soft|--c-danger-soft`.
  - `--c-border` is now `#e6d8de` and `--c-muted` is `#6b5260` (better contrast).
  - New shared component `<app-stat-card label value change tone />` and `eyebrow` input on `<app-page-header>`.
  - Rule for page owners: no hex colours, no `font-size` in px/rem, no `border-radius` in px, no hand-written `box-shadow`: use the tokens above.
- **Blocking?** no — I keep working in the design layer meanwhile.
- **Status:** open
