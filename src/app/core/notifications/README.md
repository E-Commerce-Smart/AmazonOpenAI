# Notifications — how to send one (for every feature owner)

Never write the `notifications` collection yourself. Call `notify()`:

```ts
import { NotificationService } from '@core/notifications';

private readonly notifications = inject(NotificationService);

// userId = the person who must see it (not necessarily the signed-in user)
await this.notifications.notify(
  order.userId,
  'order',                          // 'booking' | 'order' | 'rental' | 'payment' | 'quote' | 'reminder' | 'system'
  'Order confirmed',                // title, max 100 characters
  'Your order #12 is confirmed.',   // body, max 300 characters
  '/shop/orders/12',                // optional link INSIDE the app (must start with "/")
);
```

- `notify()` never throws. If the notification cannot be saved it returns `false` and your own work (order, payment, booking) is not affected.
- The bell in the header checks for new notifications every 30 seconds (the database has no push). The page is `/modules/notifications`.
- Optional email for important types (payment deadline, delivery/return reminder): call `EmailService.send(...)` yourself next to `notify()`. The in-app notification stays the main channel.
- Need another type or field? Ask Wadea (the shape is `team/entities/notifications.json`).
