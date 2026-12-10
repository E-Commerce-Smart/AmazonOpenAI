# Change request

- **From:** `wadea`
- **To (owner of the file):** `alaa`
- **Files you need changed:** only your own files: `src/app/features/advanced/event-collaboration/**`
- **What and why:** the brief for module #26 asks for invitations, task assignments, role-based permissions, shared schedules, progress tracking **and internal communication**. Invitations, roles, tasks with an assignee and a done flag, and the shared schedule are built. Internal communication is missing: team members cannot write to each other.
- **Exact change wanted:**
  1. An event discussion under the tasks: a list of messages (author name, time, text) and a box to write one (required, max 500 characters, text only; never render it as HTML).
  2. **Where to store it:** the `events` entity has no field for messages. It is Raghad's entity, so she adds an optional field in `team/entities/events.json` (I asked her in `team/requests/2026-12-10__wadea__to__raghad__modules-brief-gaps.md`), for example `comments?: [{ id: string, userId: ref:users, name: string, message: string, at: datetime }]`. Until her change is merged and `npm run gen` has created the field, write only the pure logic (`addComment(event, user, text, nowIso)`, limits, sorting) with tests; add the page part after her PR.
  3. Only the owner and the accepted team members of the event may read and write (the same check your page already uses for tasks). Read with `?? []` (the database drops empty lists).
  4. One `notify()` to each OTHER accepted team member per message (type `system`, link `/modules/event-collaboration`), never to the author. Do not wrap it in try/catch (it never throws).
  5. Tests: add, limits, a stranger cannot write, no notification to the author.
- **Blocking?** no — the rest of the module works meanwhile.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
