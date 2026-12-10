# Change request

- **From:** `sara-aldoulat`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** `src/app/features/products/pages/wishlist/wishlist.page.ts`, `wishlist.page.html`, `wishlist.page.scss`.
- **What and why:** Customers must be able to save Services, Venues, and Catering before and after signing in. Sara's listing cards now persist guest IDs in browser storage and merge them into the signed-in customer's `FavoritesRepository` rows when any corresponding listing opens. The existing Wishlist guest view only reads product IDs, so these event items cannot yet appear there.
- **Exact change wanted:** In guest mode, read unique string IDs from `marketplace-guest-service-wishlist`, `marketplace-guest-venue-wishlist`, and `marketplace-guest-catering-wishlist`; load the matching catalogs through `ServicesRepository`, `VenuesRepository`, and `CateringRepository`. Add Services, Venues, and Catering tabs for guests and signed-in customers. Render their real image and card details and allow removal from the matching guest key. On sign-in, merge each guest ID with the current user's favorites by `{userId,itemType,itemId}` without duplicates, then clear only successfully merged guest entries. Preserve the existing product guest behavior and the account's userId scoping. Keep the same item cards, details links, loading/empty/error states, and confirmation behavior.
- **Blocking?** yes — the Wishlist page is Taimaa's zone. Sara can complete listing card behavior in her own zone.
- **Status:** open
