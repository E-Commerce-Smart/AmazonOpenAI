# Change request

- **From:** `wadea`
- **To (owner of the file):** `eyad`
- **Files you need changed:** `functions/src/stripe-local-server.ts`, `functions/src/stripe-checkout.ts` (and their specs). `stripe-session.ts`, `stripe-webhook.ts` and `stripe-targets.ts` can stay as they are: they only use the `readItem` / `savePaymentOnce` / `markPaid` functions they are given.
- **What and why:** Card payment fails on the Payment page with "We could not find what you want to pay." (HTTP 404 from `handleCreateSession`). The Stripe server reads the order or rental from Firebase (`data/orders/<id>`, `data/rentals/<id>`) and writes the payment to `data/payments/<id>`. Those three collections now live in **MockAPI** (`environment.mockApiUrl/<collection>`, see `FIREBASE_COLLECTIONS` in `src/app/core/data-access/mock-api.repository.ts`: only `users`, `aiRuns`, `notifications` and `reviews` stay in Firebase). So `readItem` always gets `null`, and no order can be paid by card. `findUserId` is fine: `users` is still in Firebase.
- **Exact change wanted** (the same in both files):
  1. **Read the MockAPI address** like the other scripts do: `mockApiUrl: '...'` in `src/environments/environment.ts`. For the cloud function, add a `defineString('MOCK_API_URL')` parameter.
  2. **`readItem(type, id)`:** `GET ${mockApiUrl}/${COLLECTION_OF[type]}/${id}`. A 404 → `null`. Then pass the row to `toPayableItem(type, id, row)` as today.
  3. **`markPaid`:**
     - `GET` the row, then `changesAfterPayment(...)`.
     - Then `PUT ${mockApiUrl}/${collection}/${id}` with **the full row plus the changes**: `{ ...row, ...changes }`. MockAPI PUT replaces the whole row.
  4. **`savePaymentOnce(payment)`:** MockAPI gives the ids itself, so "only once" becomes:
     - `GET ${mockApiUrl}/payments?reference=${payment.reference}`. If a row with that exact `reference` exists → return `false`.
     - Otherwise `POST ${mockApiUrl}/payments` with the payment without its `id` → return `true`.
     - Use the id MockAPI returns as the `paymentId` given to `markPaid`, so the order points to the real payment row.
  5. Keep the safety rules exactly as they are: the amount and currency checked against the row, `row.userId === userId`, TEST keys only.
  6. Specs: replace the Firebase fake with a fetch fake for MockAPI and keep the current cases (not yours / not found → 404, already paid → 409, one payment per session).
- **Note:** MockAPI is public, so anyone with the address could also write a payment row. That's accepted for this test-mode project (same as every other collection), but don't treat `payments` as proof of payment outside the demo.
- **Blocking?** yes. Card payment (orders and rentals) can't work until this is done; the mock payment still works meanwhile.
- **Status:** open
