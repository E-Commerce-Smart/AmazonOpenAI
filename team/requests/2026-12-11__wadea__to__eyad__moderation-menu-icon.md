# Change request

- **From:** `wadea`
- **To (owner of the file):** `eyad` (Design layer hand-over)
- **Files you need changed:** `src/app/shared/layouts/nav-icons.ts`
- **What and why:** The admin menu gets a new link "Reviews & Comments" (`/admin/moderation`, page #68, branch `wadea/admin-moderation`). The icon is chosen from the last word of the path, so `moderation` has no icon yet and the test "has an icon for every link of every menu" in `dashboard-layout.spec.ts` fails.
- **Exact change wanted:** add one line to `NAV_ICONS` (a speech bubble with a check mark; change the drawing if you prefer another one):

  ```ts
  moderation: ['M4 5h16v11H9l-5 4z', 'M9 10.5l2 2 4-4'],
  ```

- **Blocking?** yes — the `wadea/admin-moderation` PR waits for this line, because without it the layout test fails on `dev`.
- **Status:** open
