# Change request

- **From:** `alaa`
- **To (owner of the file):** `wadea`
- **Files you need changed:**
  - `team/entities/orders.json` (+ generated model/repository/mock-data) — add an optional `shipping` object
  - `src/app/features/shop/pages/checkout/**` — a delivery choice step (Aramex or pick-up)
  - `src/app/features/shop/pages/order-details/**` — show the shipment and its tracking status
  - `src/app/app.routes.ts` — one lazy route for the new tracking page (frozen file)

- **What and why:** I want to add a delivery service with the carrier Aramex. It is a **mock** (like our payments): a price from city and weight, a fake tracking number (AWB), and tracking statuses. The real Aramex API can replace the mock later without changing the screens. The delivery choice must live in the checkout and the order, which are in your zone. I would like to build that part myself so that you do not have to, **without any risk of merge conflicts for you**.

- **Proposal (a limited, temporary zone loan, rule 11 — not a change of the rules):**
  1. All the new code is in my own new module `src/app/features/advanced/aramex-shipping/` (service, price rules, tracking page, tests, notifications through `notify()`). It touches none of your files.
  2. You (or I, if you allow it) make only the small edits listed above, and nothing else in your files:
     - `shipping` field on `orders` (optional, so nothing breaks): `{ carrier: 'aramex', price: money, trackingNo: string, status: enum:created|picked-up|in-transit|out-for-delivery|delivered }`.
     - In checkout: one `<app-delivery-choice>` component that I give you (it lives in my module; you only place the tag), plus the shipping price added to the total.
     - In order details: one `<app-shipment-tracking>` tag.
     - One route line in `app.routes.ts`.
  3. To avoid conflicts: you tell me when you are not editing `shop/pages/checkout` and `shop/pages/order-details`; I do the edits in ONE small PR on a fresh branch from the latest `dev` and you review it (CODEOWNERS already asks you). If you prefer, I only give you the components and you paste the 4 tags yourself — then there is no loan at all.

- **Why this is safe:** optional field only; no renames; files touched by me are 3 small ones, in one PR, merged fast; nobody else edits them in that time because you will know the window.

- **Blocking?** No. Meanwhile I build and test the whole module with a mock order, without touching your files.
- **Status:** open
