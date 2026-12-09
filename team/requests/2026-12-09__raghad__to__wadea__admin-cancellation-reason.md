# Admin cancellation reason contract

From: Raghad
To: Wadea

## Needed change
Please expose a supported admin cancellation operation for rentals, including valid transitions, a persisted cancellation reason and status history. Rentals currently have no cancellation reason field. Please add an optional field through the entity source and regenerate, or expose a shared command contract.

## Consumer
Page 57, src/app/features/admin/pages/admin-orders-rentals/admin-orders-rentals.page.ts.
Monitoring, filtering and currency-separated totals are implemented. Pending purchase orders can now be cancelled with confirmation, reason in notes and status history. Rental cancellation is pending this contract; rental return condition notes must not hold cancellation reasons.

## Suggested chat
Wadea, page 57 needs an admin cancellation contract for orders/rentals.
Please support a persisted reason and valid status transitions, especially for rentals.
The request is in this file; Raghad can connect the UI once the contract is available.
