# Change request

- **From:** `sara-aldoulat`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** `src/app/features/products/pages/wishlist/wishlist.page.html`, `wishlist.page.scss`, and `wishlist.page.ts` if needed.
- **What and why:** Sara wants a saved service to appear in Wishlist as the same visual card it has on `/services`. The Wishlist currently renders only its name, description, and a text link. The service listing already has an image card and a working favorite heart backed by `FavoritesRepository`.
- **Exact change wanted:** In the existing Services tab, render each resolved published service with its actual first image (or the same placeholder), kind and covered location, name, provider, starting price, rating, and a link to `/services/:id`, using the card layout and heart treatment from `src/app/features/services/pages/services-listing/services-listing.page.ts` as a visual reference. Keep the Wishlist's existing remove confirmation, newest-first order, loading/empty/error states, authenticated `userId` scope, and responsive/RTL behavior. The heart or remove action should update the repository row and the card state immediately. Do not import Sara's feature component into Products; implement the markup within Wishlist because cross-feature imports are forbidden. The separate multi-type request covers Venue and Catering tabs with equivalent cards.
- **Blocking?** yes — Wishlist is Taimaa's zone. Sara's listing pages already save services through the shared `Favorite` item type and repository.
- **Status:** open
