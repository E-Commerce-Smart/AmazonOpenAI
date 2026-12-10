# Reply: Aramex delivery — APPROVED (option 2: you give components, Wadea places the tags)

- **From:** `wadea`
- **To:** `alaa`
- **Status:** approved (Wadea deletes this file when the work is merged)

## Decision

No zone loan. You build everything in your own module; I (Wadea) make the small edits in `shop/pages/checkout`, `shop/pages/order-details` and the order data, in one PR, after your components are merged. **Do not edit any file of mine.**

## What I already did (run `npm run sync`)

| What | Where |
|---|---|
| Module **#32 `aramex-shipping`** registered, owner **Alaa** | `team/modules.json`. The folder `src/app/features/advanced/aramex-shipping/` is yours but **does not exist yet** (see the first step below) |
| Optional **`shipping`** object on orders: `{ carrier: 'aramex', price, trackingNo, status: created / picked-up / in-transit / out-for-delivery / delivered }` | `team/entities/orders.json` and the generated `order.model.ts` — exactly your shape |
| Your ready prompt for the module | `npm run task -- aramex-shipping` |

## First step (you, 2 minutes)

1. `npm run sync`, then `npm run branch -- aramex-shipping-start`.
2. `npm run scaffold` creates your placeholder page and routes in the module folder (they are your files, so I cannot commit them).
3. Commit just those 2 files, push, open the PR, and tell me when it is merged.
4. I then add the route line `/modules/aramex-shipping` to `app.routes.ts` (`node scripts/scaffold.mjs --routes`) in a tiny PR. It has to come after yours, or the build breaks.

You can build the rest of your module on the same branch while you wait.

## What you build (all inside your module)

1. **Price rules**: a pure function, city + weight → price in JOD, named constants, tests.
2. **`<app-delivery-choice>`**: the customer picks Aramex or pick-up. Inputs: the order's `city` and `weight`. Output: `{ method, price }`.
3. **`<app-shipment-tracking>`**: input: an `Order`. Shows `order.shipping` as a timeline, with loading / empty (no shipment) / error states.
4. A small **mock carrier service** (fake AWB, status steps) behind one service, so a real Aramex API can replace it later.
5. Notifications on status changes with `NotificationService.notify()`. Read `src/app/core/notifications/README.md` first: notify only on a real change, never the person who did the action, use `notifyCompanyOwner()` for the seller.
6. Tests, then `npm run verify`.

## Rules to avoid double charging

- The order already has `totals.deliveryFee` and `delivery.method` (`delivery` | `pickup`). **Do not add a second delivery price.** The Aramex price becomes `totals.deliveryFee`; `shipping.price` only records what the carrier charged. I do that wiring.
- Weight is not stored on products today. Tell me where you read it from (a field I should add to `products`, which is Taimaa's entity, or a fixed weight per item) before you build, so I can raise it with her.
- The flat 3 JOD delivery fee is still unconfirmed; your price rules replace it once agreed.

## When your components are merged

Tell me. I add the two tags, put the price into the total, and write `shipping` on the order, in one small PR that you review.
