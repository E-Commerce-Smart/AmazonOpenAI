# Change request

- **From:** taimaa
- **To (owner of the file):** wadea
- **Files you need changed:** `src/app/shared/layouts/public-layout.html`, `src/app/shared/layouts/public-layout.ts`, `src/app/shared/layouts/public-layout.scss` (and the cart-owned service if needed)
- **What and why:** Customers need a visible cart entry in the site navigation so they can reach the existing `/shop/cart` page and continue through `/shop/checkout`. Product purchases are already persisted through the cart repository; the navbar should show the signed-in customer's current item count and refresh it when cart contents change or the cart page is opened.
- **Exact change wanted:** Add an accessible cart link to `/shop/cart` in the shared header actions, with a visible quantity badge and a clear empty-cart state/count. Load the count for the signed-in customer from the existing cart repository/service, clear it on logout, and refresh after navigation to/from the cart so additions and quantity/removal changes are reflected. Keep the existing checkout flow and public layout navigation behavior.
- **Blocking?** no — product detail page will show a direct “View cart and continue checkout” link after a successful add.
- **Status:** open
