# Change request

- **From:** `wadea`
- **To (owner of the file):** `raghad`
- **Files you need changed:** only your own files: `team/entities/events.json` (+ `npm run gen`), `src/app/features/advanced/multi-event/**`, `src/app/features/advanced/event-dashboard/**`, `src/app/features/events/**`, `src/app/features/admin/**`
- **What and why:** I checked your modules against the project brief (code and data models only). The event dashboard (#25) matches its brief. These are the gaps, most important first.

## 1. A new optional field on events (needed by Alaa) — do this first, it is small
Alaa builds the internal communication of module #26 and needs a place for messages. Add to `team/entities/events.json` an OPTIONAL list, then run `npm run gen` and commit the entity file with its generated files together (RULES §10):
`"comments?": [{ "id": "string", "userId": "ref:users", "name": "string", "message": "string", "at": "datetime" }]`
It is additive, so nothing breaks. Tell Alaa when it is merged.

## 2. Module #27 Multi-Event Management — "each event has its own budget, suppliers, bookings, schedules and performance reports"
The table shows budget, actual allocations, remaining, tasks and requirements per event. Missing per event: the **suppliers** (list the companies of the event's bookings / rentals / orders with the amount), the **schedule** (number of sessions and the next one) and a short **performance** line (planned vs actual budget, share of tasks done). A link per event to its report page is enough for the full report.

## 3. Notifications that belong to your files (from Eyad's notifications guide, section 6)
- Schedule change: when someone other than the owner changes `event.schedule`, `notify()` the owner (type `system`, link `/events/<id>`).
- Event milestone: 3 days before `startDate`, one `reminder` to the owner. Create it ONCE: look in `NotificationService.items()` first, or use `createRemindersOnce()`.
- Admin pages: when an admin changes an order, rental or booking status, tell the customer (types `order` / `rental` / `booking`).

## 4. Admin page #57 and small cleanup
- Cancelling a rental needs a reason. `@core/rental-engine` has `adminCancelChanges(rental, reason, adminUserId, nowIso)` and `canAdminCancel(status)`. Page #57 does not use them yet; save the result with `RentalsRepository.update`.
- `my-events`, `event-details` and `event-requirements` still contain the line `// TODO: replace the placeholder below with the real page.` Remove it.

- **Exact change wanted:** the list above.
- **Blocking?** item 1 blocks Alaa's message feature; the rest does not block anyone.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
