# Change request

- **From:** `sara-aldoulat`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** `src/app/features/products/pages/wishlist/wishlist.page.ts`, `src/app/features/products/pages/wishlist/wishlist.page.html`, `src/app/features/products/pages/wishlist/wishlist.page.scss`
- **What and why:** Extend the existing Wishlist page to render saved services, venues, and catering offers alongside products. The generated `Favorite.itemType` already includes `product | service | venue | catering | company`, so no favorites entity shape change is needed. Sara's listing and detail pages need to use the shared favorites contract requested from Wadea so signed-in and guest favorites stay synchronized.
- **Exact change wanted:** Add tabs/filters for Products, Services, Venues, and Catering. Resolve each saved `itemId` through its existing repository and render the real image, name, price, category/kind, and provider when available. Keep newest-first order, existing loading/empty/error and unauthenticated behavior, remove through the existing favorites flow, and route each card to its detail page and relevant purchase/booking flow. Scope rows to the authenticated user's `userId` and prevent display/removal of another customer's rows.
- **Blocking?** yes — the listing and detail pages need the shared Wishlist consumer to display and synchronize these item types. I am requesting a shared state contract from Wadea; I will not edit these Wishlist files from my zone.
- **Status:** open
