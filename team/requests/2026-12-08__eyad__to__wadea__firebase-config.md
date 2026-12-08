# Change request

- **From:** `eyad`
- **To (owner of the file):** `wadea`
- **Files you need changed:** `src/environments/environment.ts`, `database.rules.json`
- **What and why:** Login and Register (pages #36 and #37, branch `eyad/auth-foundation`) now run on the new Realtime Database data layer through `UsersRepository` / `CompaniesRepository` (no code changes were needed). Two things need you.

## 1. Firebase web config for the project `openai-68166`

`environment.ts` still has `apiKey: 'REPLACE_ME'` and `appId: 'REPLACE_ME'`. Eyad registers the web app in the `openai-68166` console and sends you both values (the Firebase web config is public by design, never a service-account key). Eyad also enables **Email/Password** and **Google** under Authentication of that project, and adds your Google account as **Owner**.

(An older config for the project `smart-event-platform-17738` was sent earlier; please ignore it, we use `openai-68166`.)

## 2. `database.rules.json`: `data/users` and `data/companies` are open to any logged-in user

Today `data/users` has `".write": "auth != null"`, so any signed-in person can change **any** user record from the browser: set their own `role` to `admin`, flip a pending company to `active`, or read everybody's email. The same holds for `companies` (write) and `users` (read). The pending-approval flow is only a screen, not a protection.

Suggested direction (you decide the exact rules; Alaa's security review can check them):
- `data/users/$id`: allow create only when `newData.child('uid').val() === auth.uid`, `role` is `customer`, `company` or `provider` (never `admin`), and `status` is `active` for customers and `pending` for the others; refuse any later change of `role`, `status` and `uid` by the owner.
- Moving `role` / `status` changes (admin approval, Alaa's pages #52 and #53) behind a real admin check (for example a custom claim set by a Cloud Function, or an `admins/<uid>` node that browsers cannot write).
- Reading `data/users`: each person reads only their own record. Today AuthService finds the profile with `UsersRepository.list({ uid })`, which downloads the whole collection. If you add an index such as `userIdsByUid/<uid>` we can read one record instead (tell me the shape and I will switch AuthService).

- **Blocking?** Part 1: yes, for trying login in the browser. Part 2: no, but it should be fixed before anyone real uses the app. Meanwhile the pages and the tests work with a fake database.
- **Status:** open
