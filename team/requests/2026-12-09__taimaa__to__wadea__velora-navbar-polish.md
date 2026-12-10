# Change request

- **From:** taimaa
- **To (owner of the file):** wadea
- **Files you need changed:** `src/app/shared/layouts/public-layout.html`, `src/app/shared/layouts/public-layout.scss`, `public/brand/velora.svg`
- **What and why:** The site brand is now VELORA. The shared navigation still shows VenueKit, and the current header needs a more polished finish that matches the supplied VELORA logo reference.
- **Exact change wanted:** Replace the VenueKit mark and wordmark in the shared navbar with a compact linked-V gold monogram and a tracked `VELORA` wordmark. Use a dark plum background, subtle warm border, clear spacing, a refined active-link treatment, and a gold sign-up button. Keep all existing route links, auth actions, accessible labels/focus states, and the responsive menu behavior. Add the reusable vector asset at `/brand/velora.svg` and update the brand's accessible name to VELORA. Match the supplied image's gold-on-dark identity without changing page content.
- **Blocking?** yes — the navbar is Wadea-owned shared UI; it must be updated by its owner for the new identity to appear site-wide.
- **Status:** open
