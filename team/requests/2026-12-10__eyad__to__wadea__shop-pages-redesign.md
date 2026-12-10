# Change request

- **From:** eyad
- **To (owner of the file):** wadea
- **Files you need changed:** `src/app/features/shop/**` — the pages Cart (`/shop/cart`), Checkout (`/shop/checkout`) and Payment (`/shop/payment`) (and, for the same look, Confirmation).
- **What and why:** Eyad asked for a more modern, more beautiful design of these three pages. The shop folder is yours, so Eyad cannot edit it (rules §3). Eyad has already given his 8 AI pages the new look below, so the shop would match.
- **Exact change wanted (design only, no logic change):**
  - Use the Velora tokens from `src/styles/_tokens.scss` (Warm Ivory background, Deep Mauve `#60344e`, Champagne Gold `#f4be82`); no new colors.
  - A calm hero header per page (same gradient as the AI pages: `radial-gradient(circle at 90% 0%, rgb(244 190 130 / .35), transparent 55%), linear-gradient(135deg, #3a2230, #60344e)`) with the page title and a short sentence.
  - The 4-step progress bar (Cart, Details, Payment, Confirm): larger dots, the current step in gold, finished steps filled with a check, a thin line between them.
  - Cart: item card with a bigger image, quantity stepper as one pill (− 1 +), a sticky "Order summary" card on the side (subtotal, delivery note, one strong "Checkout" button) instead of a button floating in an empty box.
  - Checkout: two columns, the form on the left in one soft card with clear labels and inline errors, the "Your order" summary on the right (sticky), totals in a clear table with the Total in bold.
  - Payment: the "Visa / credit card" choice as a selectable card with a lock icon and a short line "Secure payment by Stripe (test mode)", a clear primary "Pay 10.50 JOD" button full width, "Back to cart" as a quiet link; keep the loading, empty and error states and the USD hint.
  - Keep: logic, validation, route params, `<app-data-state>` states, accessibility, RTL (logical CSS properties).
- **Blocking?** no — Eyad keeps working on the Stripe flow meanwhile.
- **Status:** open
