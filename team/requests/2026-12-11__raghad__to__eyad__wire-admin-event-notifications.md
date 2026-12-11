# Wire Raghad's notification helpers into the temporarily handed-over pages

- **From:** raghad
- **To (owner of the file):** eyad (temporary design layer)
- **Files you need changed:**
  - src/app/features/admin/pages/admin-orders-rentals/admin-orders-rentals.page.ts and its spec
  - src/app/features/admin/pages/admin-bookings/admin-bookings.page.ts and its spec
  - src/app/features/events/pages/create-event/create-event.page.ts and its spec
  - src/app/features/events/pages/my-events/my-events.page.ts and its spec
  - src/app/features/advanced/event-dashboard/event-dashboard.page.ts and its spec
- **What and why:** The notifications prompt assigns these events to Raghad, but the current zone checker assigns every page and page spec to Eyad. Helpers and isolated tests are ready in Raghad-owned service files; no page, template, route, auth, notification core, or database rules were changed. The helpers are NOT active until these calls are wired.
- **Blocking?** yes, for live notifications and the two-user browser check. Raghad completed the services and unit tests without editing your pages.
- **Status:** open

## Exact change wanted

In both admin pages import and inject the helper from the same admin feature:

```ts
import { AdminStatusNotificationsService } from '../../services/admin-status-notifications.service';
private readonly statusNotifications = inject(AdminStatusNotificationsService);
```

In `cancelOrder()`, only after the successful repository update and local state changes:

```ts
await this.statusNotifications.orderChanged(latest, updated);
```

In booking `cancel()`, only after the successful repository update and local state changes:

```ts
await this.statusNotifications.bookingChanged(latest, updated);
```

There is currently no rental-status mutation on the admin page. Do not add one for this request. If one is introduced, call `rentalChanged(latest, updated)` after its successful save. The helper already covers this case.

In the two events pages:

```ts
import { EventNotificationsService } from '../../services/event-notifications.service';
private readonly eventNotifications = inject(EventNotificationsService);
```

- Create page: after `events.create(...)` succeeds, call `await this.eventNotifications.created(event)` before navigation. Creating your own event intentionally sends nothing.
- My Events page: after `repository.update(...)` succeeds, call `await this.eventNotifications.changed(event, updated)`. A name-only save or an owner editing their own event intentionally sends nothing. Date/status changes combined produce a single message. Cancellation uses the same call.
- Do not call on loading, resetting forms, moving sessions, or deleting an event. Do not notify before saving or after a failed save.

In the event dashboard:

```ts
import { EventRemindersService } from './event-reminders.service';
private readonly eventReminders = inject(EventRemindersService);
```

After loading and assigning the current user's events, call `void this.eventReminders.check(this.events())`. The service refreshes saved notifications before checking matching type, title, text AND event link; a closed/reopened dashboard does not duplicate the reminder. A changed event date can produce a new reminder. Cancelled/completed/past events are excluded. It handles read failures without blocking the dashboard and coalesces overlapping checks.

## Page tests and manual verification to finish

Mock these helpers in existing page tests. Check they are called after the successful save with the latest/updated records; no call after a failed save or a refused cancellation. Also test helpers resolving `false` leave the page's saved state and success flow intact. Mock `EventRemindersService.check` in dashboard tests.

With two test accounts: cancel a pending order or accepted booking as admin A; customer B should see one notification within 30 seconds, with the correct link. Open a near-date event dashboard as its owner twice and verify only one reminder. Do not use real customer transactions for this check.

Keep the Raghad completion checkbox unchecked until the page hooks and this live test are done.
