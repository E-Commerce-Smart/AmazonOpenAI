# Change request

- **From:** taimaa
- **To (owner of the file):** wadea
- **Files you need changed:** `src/app/shared/layouts/public-layout.html`, `src/app/shared/layouts/public-layout.scss`
- **What and why:** The public site should use the Velora identity consistently. The existing shell still renders a full width VenueKit header/footer, while the Home page used a duplicate preview navbar. Taimaa has removed that duplicate from Home and requests the shared shell to carry the actual brand.
- **Exact change wanted:** Replace the old header brand with the gold Velora monogram and tracked VELORA wordmark; restyle the header as a refined, rounded capsule with responsive spacing and existing links/auth actions intact. Make it sticky with a transparent background at the top and a readable translucent plum/blur surface after scroll. In the shared footer use the Velora logo, add an Amman, Jordan map embed (OpenStreetMap), and accessible social icons only for verified official Velora profiles; keep existing navigation links and responsive behavior.
- **Blocking?** yes — the shared shell is Wadea-owned. Taimaa is updating Home, About and Contact pages within her own public-pages zone meanwhile.
- **Status:** open
