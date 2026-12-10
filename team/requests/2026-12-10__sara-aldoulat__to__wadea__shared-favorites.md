# Change request

- **From:** `sara-aldoulat`
- **To (owner of the file):** `wadea`
- **Files you need changed:** Add a shared favorites state/service under `src/app/core/` (or another shared location you own); update `src/app/shared/layouts/public-layout.html` and `.ts` only if the existing Navbar heart needs new behavior.
- **What and why:** Services, venues, and catering listing/detail pages need to share saved state with the existing products Wishlist. The current `FavoritesRepository` is generic and `Favorite.itemType` already supports `service`, `venue`, and `catering`, but cross-feature imports are forbidden and the product guest wishlist service is feature-local. A shared contract allows all feature pages to update the same favorites without creating a second wishlist system.
- **Exact change wanted:** Expose a shared favorites API for pages, such as `isSaved(itemType, itemId)`, `toggle(itemType, itemId)`, and reactive `items`/`refresh()` state. For authenticated users, derive `userId` from `AuthService.profile()` inside the service, list/create/delete with `FavoritesRepository`, prevent duplicates by `(userId, itemType, itemId)`, and reject removal of rows owned by another user. Preserve current guest product-wishlist behavior while allowing guest entries to keep typed `(itemType, itemId)` values through refresh; document migration from the existing product ID-only local-storage list. Keep the Navbar heart routed to `/products/wishlist`; no visual change is requested unless needed to preserve that link.
- **Blocking?** yes — all three listing and detail pages need one shared reactive contract for click feedback and synchronized favorite state. I will not import from the product feature or create a parallel local-storage wishlist.
- **Status:** open
