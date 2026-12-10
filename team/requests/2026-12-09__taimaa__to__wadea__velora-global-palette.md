# Change request

- **From:** taimaa
- **To (owner of the file):** wadea
- **Files you need changed:** `src/app/shared/layouts/public-layout.scss` (and any Wadea-owned shared shell styles used by the public navigation/footer)
- **What and why:** Taimaa's public, company, product, and AI pages now use the supplied Velora event design colors. The shared navigation/footer is outside Taimaa's ownership, so it needs the same palette from its owner to keep the full site consistent.
- **Exact change wanted:** Apply the design tokens `#241B24` deep plum, `#60344E` deep mauve, `#F4BE82` champagne gold, `#FAF5EE` warm ivory, `#F1E8DE` ivory shade, `#C9A7B7` mauve tint, `#D8C5CF` border, and `#7A5E6B` muted text to the shared header, footer, and navigation states. Keep text contrast accessible and preserve current navigation behavior/layout.
- **Blocking?** no — all Taimaa-owned page styles use the palette; the shared shell is already dark plum adjacent to the reference palette.
- **Status:** open
