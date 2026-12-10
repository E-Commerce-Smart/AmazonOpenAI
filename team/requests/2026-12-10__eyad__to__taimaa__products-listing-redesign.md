# Change request

- **From:** `eyad`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** `src/app/features/products/pages/products-listing/products-listing.page.html`, `products-listing.page.scss`, `src/app/features/products/marketplace-design.scss` (the header and the cards), `src/app/features/products/components/product-card.component.ts` (look only)
- **What and why:** The equipment page (`/products`) looks different from the rest of the site now (the UI/UX design system image of the team: Deep Mauve, Champagne Gold, Warm Ivory). The big header is about 580 px tall, its title is huge and the right half is empty, so the products start far below the fold. Please make it compact and modern, with the same look as the AI pages (`/ai/event-designer`: hero, chips, cards).
- **Exact change wanted (all colours are already tokens in `src/styles/_tokens.scss`, do not hard-code them):**
  1. **Hero** (`<header>`): max about 14rem tall, `padding: var(--space-5) var(--space-4)`, `border-radius: var(--radius-lg)`, `box-shadow: var(--shadow)`, background `radial-gradient(circle at 90% 0%, rgb(244 190 130 / .35), transparent 55%), linear-gradient(135deg, #3a2230, #60344e)`. Kicker = a gold pill (`background: rgb(244 190 130 / .18); color: var(--c-gold); font-size: .78rem; letter-spacing: .04em; text-transform: uppercase`). Title `h1`: `font-family: var(--font-heading); font-size: clamp(1.7rem, 4vw, 2.4rem); color: #fff8f0`. Subtitle `#ead9e1`.
  2. **Hero buttons** (Advanced search, Compare, Wishlist, Search by photo): pills with a thin gold border (`1px solid rgb(244 190 130 / .4)`, text `#ffe7cc`), hover = gold background with `var(--c-on-gold)` text.
  3. **Offer chips** ("All equipment / Shop to buy / Browse rentals"): active = `background: var(--c-accent); color: #fff`, inactive = `var(--c-surface)` with `1px solid var(--c-border)`, `border-radius: var(--radius-pill)`, hover border `var(--c-accent)`.
  4. **Filters panel** (left): `background: var(--c-surface)`, `border: 1px solid var(--c-border)`, `border-radius: var(--radius-lg)`, `box-shadow: var(--shadow)`; group titles in `var(--font-heading)` and `var(--c-heading)`.
  5. **Product cards**: image on top with `border-radius: var(--radius)`, wishlist heart as a round button on the image, price in `var(--c-accent)` bold, "Add to cart" a full-width primary button, hover `translateY(-2px)` + `var(--shadow)` (keep the `prefers-reduced-motion` rule you already have).
  6. Keep every `aria-*`, route and test hook; this is only styles and markup around them. Check loading / empty / error states and the mobile view (390 px).
- **Blocking?** No. I do not touch your files. I only changed my own AI pages with the same look (see `src/app/features/ai/event-designer/event-designer.page.ts` for the hero CSS you can copy).
- **Status:** open
