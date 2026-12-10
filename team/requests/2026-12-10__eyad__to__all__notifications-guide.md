# Notifications — how EVERY member must send them (ready prompt for the whole team)

- **From:** eyad
- **To:** wadea, alaa, taimaa, sara-aldoulat, sara-alrjoub, raghad (and Eyad himself)
- **Files you need changed:** only files inside **your own zone** (listed per member in section 6)
- **Blocking?** no — each member does it on their own branch, one small PR each
- **Status:** open (each owner deletes nothing; when you finish your part, tick your line in section 8 in your PR description)

> **How to use this file.** Copy EVERYTHING below into your AI assistant (Claude Code, Codex, Cursor, Copilot…) and tell it
> "I am `<your key>`, do the notifications task for my zone". Humans: read it the same way.
> These instructions follow `RULES.md`. If anything here conflicts with `RULES.md`, `RULES.md` wins.

---

## 1. What is the problem?

The notification system is built and tested (by Wadea), but **almost nothing creates notifications**, so the bell is always empty:

| Part | State |
|---|---|
| Bell in the header (`app-notification-bell`, signed-in users) | works |
| Page `/modules/notifications` | works |
| `NotificationService.notify()` | works, never throws |
| Polling for new ones every 30 seconds | works |
| **Orders, rentals, payments, bookings, quotes/RFQs, contact messages, reviews, contracts… call `notify()`** | **NO — nobody calls it** |
| Admin approvals (users/companies) and team invites | write the collection directly (see Alaa, section 6) |

**Goal:** every important change of status in the platform tells the person it concerns, through `notify()`, in a consistent way.

## 2. Rules you must follow (from `RULES.md`) — read before you code

1. **Start the session the normal way:** `npm run begin`, then `npm run sync` (rule 1.1: pull first). Not up to date → stop.
2. **Own branch, never `dev`/`main`:** `npm run branch -- notifications-<area>` → `<you>/notifications-<area>` (e.g. `sara-alrjoub/notifications-seller-orders`). One branch = one area. Never `--no-verify`, never force-push.
3. **One file = one owner.** Edit ONLY files in your zone (`npm run who -- <path>`). If the spot you need is in someone else's file, do NOT edit it: write a request file `team/requests/<date>__<you>__to__<owner>__<slug>.md` from `_TEMPLATE.md` (§3 of RULES).
4. **Do not change the notification system** (`src/app/core/notifications/**`, the entity `team/entities/notifications.json`, `database.rules.json`): that is **Wadea's**. Need a new type or a new field → request file to Wadea.
5. **Never write the `notifications` collection yourself** (no `NotificationsRepository`). Only `NotificationService.notify()`. Features never touch the database directly (RULES §8).
6. **No new npm packages. No cross-feature imports.** `notify()` comes from `@core/notifications` (allowed: core is shared).
7. **Simple, clear code a beginner can read** (RULES §7.1): small functions, full-word names, early `return`, no clever RxJS, no `any`, named constants, short comments that say WHY.
8. **Tests are mandatory** (RULES §18): Vitest `*.spec.ts` next to your code.
9. **No secrets, no real card data** in titles/bodies. Payments are mock.
10. **When in doubt, STOP and ASK.** Explain in the teammate's language and level (`team/profiles/<you>.json`).

## 3. The API (exactly how to call it)

```ts
import { NotificationService } from '@core/notifications';

private readonly notifications = inject(NotificationService);

// userId = the person who must SEE it (the customer, the company owner, the admin…) — not necessarily the signed-in user.
await this.notifications.notify(
  order.userId,                      // who
  'order',                           // type: 'booking' | 'order' | 'rental' | 'payment' | 'quote' | 'reminder' | 'system'
  'Order confirmed',                 // title  (max 100 characters)
  'Your order ORD-2026-0012 is confirmed.', // body (max 300 characters)
  '/shop/orders/' + order.id,        // optional link INSIDE the app, must start with "/"
);
```

- It returns `true/false` and **never throws**. A failed notification must never break the order, payment or booking that called it. Do **not** wrap it in `try/catch` and do not show an error to the user because of it.
- Call it **after** your own save succeeded (after `await repository.create/update(...)`), never before.
- The bell checks every **30 seconds** (the database has no push). The recipient sees it after at most 30 s, and only when signed in. This is expected, not a bug.
- Optional e-mail for important events: call `EmailService.send(...)` yourself next to `notify()` (Alaa owns the templates). The in-app notification stays the main channel.

## 4. Design rules (so the notifications are useful, not noisy)

| Rule | Why |
|---|---|
| Notify **the person the event concerns**: the customer for their own order/booking/rental; the company owner for new orders/bookings/rentals of their company; admins for things that need approval. | Notifying the wrong person is worse than none. |
| **Do not notify the person who did the action** about their own action (a seller who changes an order status must not get a "status changed" for it; the customer should). Compare `recipientId !== actorId` (actor = `AuthService.profile()?.id`). | No self-spam. |
| Notify **only when a status really changes** (compare old and new value), never on page load, refresh, or saving without a change. | No duplicates. |
| **One** notification per event and per recipient. If you update many rows (bulk action), send one summary or one per row — but never in a loop that can fire twice. | No floods. |
| Company recipient = the company owner: `CompaniesRepository.get(companyId)` → `company.ownerUserId`. | Orders/bookings/rentals only carry `companyId`. |
| Title = short and clear, body = one sentence with the number/name. **No** card data, passwords, tokens, phone, e-mail, or other private data in the text. | Privacy. |
| `link` = a real route that exists, starts with `/`, e.g. `/shop/orders/<id>`, `/rentals/<id>`, `/bookings`, `/events/<id>`, `/seller/orders`. Never an external URL. | `safeLink()` drops anything else. |
| Pick the right type: order→`order`, rental→`rental`, booking (service/venue/catering)→`booking`, payment→`payment`, RFQ/quote→`quote`, time-based→`reminder`, anything else (approvals, contracts, welcome)→`system`. | The page filters by type. |
| English text now; when the i18n service is available (Taimaa) text moves there. Do not hard-code Arabic. | Consistency. |

## 5. How to write the code (pattern to copy)

Keep it tiny. Put the text in one small function so it is easy to test, then call `notify()` after the save:

```ts
// in <your-feature>/services/…logic.ts — no Angular, easy to unit test
export function orderStatusMessage(order: Order, status: Order['status']): { title: string; body: string } {
  return { title: 'Order update', body: `Your order ${order.number} is now ${status}.` };
}

// in the page/service, right after the successful update:
await firstValueFrom(this.ordersRepository.update(order.id, { status }));
const isChange = order.status !== status;
const isNotMe = order.userId !== this.auth.profile()?.id;
if (isChange && isNotMe) {
  const message = orderStatusMessage(order, status);
  await this.notifications.notify(order.userId, 'order', message.title, message.body, `/shop/orders/${order.id}`);
}
```

**Tests you must add** (mock the service, no real database):

```ts
const notifications = { notify: vi.fn().mockResolvedValue(true) };
// providers: [{ provide: NotificationService, useValue: notifications }]
expect(notifications.notify).toHaveBeenCalledWith('user-1', 'order', 'Order update', expect.stringContaining('shipped'), '/shop/orders/o1');
// and: no call when the status did not change; no call when recipient is the actor;
// and: when notify resolves false (mockResolvedValue(false)) the page still finishes its own job without error.
```

## 6. WHO DOES WHAT — find your name, do only your part

Every row = one event to notify. `Recipient` = who gets it. Files are the **current places** where these events happen (search the folder if a file moved). If a row needs a spot outside your zone → request file (rule 3).

### Wadea (`wadea`) — platform, money path, provider area
Owns the notification system and the order/rental/payment flow.
| Event | Where | Recipient · type · link |
|---|---|---|
| Order placed | `features/shop/services/shop-checkout.service.ts` | customer · `order` · `/shop/orders/<id>` ("Order received") **and** company owner · `order` · `/seller/orders` ("New order") |
| Payment paid / failed | `features/shop/services/shop-payment.service.ts` | customer · `payment` · `/shop/orders/<id>` |
| Order cancelled / refunded by the customer | `features/shop/pages/my-orders`, `order-details` | company owner · `order` |
| Rental requested | `features/rentals/services/rental-checkout.service.ts` | customer · `rental` · `/rentals/<id>` **and** company owner · `rental` · `/seller/rentals` |
| Rental status changes done in your pages (cancel, return…) | `features/rentals/**` | the other side · `rental` |
| Provider bookings: status changes made in the provider area | `features/provider/**` | customer · `booking` · `/bookings` |
| Reminders (delivery day / return day / payment deadline) | `features/dashboard/**` or `core/notifications` | customer · `reminder`. Without a server, check when the person opens the dashboard and create the reminder **once** (look in `items()` first to avoid duplicates). |
Also (system, only you): show the bell in the other layouts (seller / provider / admin / dashboard) — today it exists only in `public-layout`; update `src/app/core/notifications/README.md` (it says "never write the collection yourself": make sure the team follows it); add the missing types if the team asks for one.

### Alaa (`alaa`) — approvals, contracts, collaboration, email
| Event | Where | Recipient · type · link |
|---|---|---|
| **Replace the direct writes by `notify()`**: user approved / rejected / suspended | `features/admin-users/pages/manage-users`, `services/manage-users.logic.ts` (now uses `NotificationsRepository`) | the user · `system` · `/account/profile` |
| Same for company approved / rejected / suspended | `features/admin-companies/**` | company owner · `system` |
| Team invite (collaboration) | `features/advanced/event-collaboration/**` (now uses the repository) | the invited user · `system` · `/events/<id>` |
| Contract sent for signature / signed by the other party / completed / cancelled | `features/advanced/digital-contracts/**` | the other party · `system` · the contract page |
| Deposit held / released / forfeited | `features/advanced/digital-contracts/**` | customer · `payment` |
Keep the e-mails you already send (approval/rejection) — add `notify()` next to them.

### Taimaa (`taimaa`) — public site and marketplace
| Event | Where | Recipient · type · link |
|---|---|---|
| New review on a company's product/company | `features/products/**`, `features/companies/**` | company owner · `system` · the product/company page |
| Reply to someone's comment / review | `features/products/**` (comments, replies) | the author of the comment · `system` · the product page |
| Contact message sent (for admins) | `features/public/pages/contact` | an admin user · `system` ("New contact message"). Find admins through the users repository (`list({ role: 'admin' })`). |
| Wishlist item back in stock / price changed (only if your prompt asks for it) | `features/products/**` | wishlist owner · `system` |
Keep it modest: reviews/replies/contact are the real ones.

### Sara Aldoulat (`sara-aldoulat`) — services, venues, catering, RFQs
| Event | Where | Recipient · type · link |
|---|---|---|
| Booking requested (service / venue / catering) | `features/services/pages/service-booking`, `features/venues/pages/venue-booking`, `features/catering/pages/catering-booking` | customer · `booking` · `/bookings` ("Booking request sent") **and** company owner · `booking` · `/seller/bookings` ("New booking") |
| Booking cancelled by the customer | `features/bookings/**` | company owner · `booking` |
| New quote received for an RFQ | `features/advanced/rfq-bidding/**` | RFQ owner (`rfq.userId`) · `quote` |
| Quote shortlisted / accepted / rejected | `features/advanced/rfq-bidding/**` | company owner of the quote · `quote` |
| RFQ closed / awarded | `features/advanced/rfq-bidding/**` | every company that quoted · `quote` |

### Sara Alrjoub (`sara-alrjoub`) — seller dashboard
| Event | Where | Recipient · type · link |
|---|---|---|
| Seller changes an **order** status (confirmed, preparing, shipped, delivered, cancelled) | `features/seller/pages/manage-orders` | the customer (`order.userId`) · `order` · `/shop/orders/<id>` |
| Seller accepts / rejects / completes a **booking** | `features/seller/pages/manage-bookings` | the customer · `booking` · `/bookings` |
| Seller approves / rejects / delivers / marks returned a **rental** | `features/seller/pages/manage-rentals` | the customer · `rental` · `/rentals/<id>` |
| Low stock after a sale (only if the page already computes it) | `features/seller/pages/inventory-management` | the seller · `reminder` · `/seller/inventory` |
The seller is the actor: do **not** notify them about their own action (rule in section 4).

### Raghad (`raghad`) — events and admin
| Event | Where | Recipient · type · link |
|---|---|---|
| Admin changes an **order** or **rental** status | `features/admin/pages/admin-orders-rentals` | the customer · `order` / `rental` |
| Admin changes a **booking** status | `features/admin/pages/admin-bookings` | the customer · `booking` · `/bookings` |
| Event created / date or status changed / cancelled | `features/events/**` | the event owner · `system` · `/events/<id>` (only if someone else changed it) |
| Event is close (for example 3 days before) | `features/advanced/event-dashboard/**` | the event owner · `reminder` — create it **once** (check `items()` first) |

### Eyad (`eyad`) — authentication and AI features
| Event | Where | Recipient · type · link |
|---|---|---|
| Account created (welcome) | `features/auth/**` after register | the new user · `system` · `/` |
| A company / provider registers and waits for approval | `features/auth/**` | every admin · `system` · `/admin/companies` (find admins through the users repository) |
| AI features: no notification (the person is on the page and sees the result). | `features/ai/**` | — |

## 7. Finish checklist — do ALL, report each line (RULES §18)

1. **Tests**: for every event you added — `notify` is called with the right user, type, title/body and link; **not** called when nothing changed; **not** called when recipient = actor; the page still finishes when `notify` returns `false`.
2. **Try it by hand** (`npm start`) with two browsers (or one normal + one private window): do the action as user A, sign in as user B, wait ≤ 30 s → the bell shows the number and `/modules/notifications` lists it. Check the console: no errors or warnings caused by your code.
3. `npm run verify` — fix the cause of any failure; never silence it or use `--no-verify`.
4. `npm run sync` again; resolve conflicts only in your own files (a conflicted file that is not yours → stop and ask its owner); `npm run verify` once more.
5. Read `git diff`: only your zone, no debug logs, no commented-out code, no secrets.
6. Commit with Conventional Commits and the feature as scope, e.g. `feat(seller): notify the customer when an order status changes`. Push **your own branch** only and open the PR into `dev`. Small PR (under ~400 changed lines). Report what you built, what you tested and what is left.

## 8. Who has finished (tick in your PR description)

- [ ] wadea — order, payment, rental, provider, reminders, bell in other layouts
- [ ] alaa — approvals, companies, invites, contracts, deposits (use `notify()` instead of the repository)
- [ ] taimaa — reviews, replies, contact messages
- [ ] sara-aldoulat — bookings (service/venue/catering), RFQ and quotes
- [ ] sara-alrjoub — seller orders, bookings, rentals
- [ ] raghad — admin orders/rentals/bookings, events
- [ ] eyad — welcome and "company waiting for approval"

## 9. If you are blocked

- The spot is in another member's file → request file (section 2, rule 3) and keep going with the rest.
- You need a type that does not exist, or the shape of a notification must change → request file to **wadea**.
- You do not know who the recipient is → ask before guessing; a notification to the wrong person is worse than none.
- You are not sure how to do something safely → STOP and ask (rule 12).
