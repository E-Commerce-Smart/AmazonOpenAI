# Request: add an invitation `status` and a `manager` role to `events.team[]` (optional, no rush)

- **From:** Alaa
- **To (owner of the file):** Raghad
- **Files you need changed:** `team/entities/events.json` (then `npm run gen`)
- **Date:** 2026-12-09
- **Blocking?** No. Module #26 (Event Collaboration) already works with the current shape.
- **Status:** open

## What and why
The brief of module #26 wants the team members of an event with a role (viewer / editor / manager) and a status (invited / accepted).
Your `events.team[]` has `role: owner|organizer|viewer` and `permissions: string[]`, but no status.
To avoid asking you for a breaking change I store the data like this (all in `features/advanced/event-collaboration/event-collaboration.logic.ts`):

- editor → `role: 'organizer'`, manager → `role: 'organizer'` + permission `'manage-team'`, viewer → `role: 'viewer'`
- invitation state → permission `'invited'`, then `'accepted'` after the user accepts

This works but is a little hidden. If you prefer a clear shape, an **additive, optional** change is enough (nothing breaks):

```
team: [{ userId, email, role: enum:owner|organizer|viewer|editor|manager, status?: enum:invited|accepted, permissions }]
```

If you add it, tell me and I will switch the logic file to the new fields (one small change in my module).

Also for your pages: the helper `canEdit(event, userId)` is exported from my module folder (`event-collaboration.logic.ts`). Your pages must not import it (no cross-feature imports); copy the 6 lines if you need the same rule.

## Meanwhile
I keep the permission-based encoding. Nothing else is needed from you.
