# Request: security findings in the auth files (suspended users, profile refresh, password change, users key)

- **From:** Alaa
- **To (owner of the files):** Eyad
- **Files you need changed:** `src/app/core/auth/guards.ts`, `src/app/core/auth/auth.service.ts`, the way `data/users` is keyed
- **Date:** 2026-12-09
- **Blocking?** No. My pages work without it, but finding B is a real hole.
- **Status:** open

## What and why
Findings of my security review (2026-12-09) in your zone:

### B (MEDIUM) — `authGuard` does not check the user status
`authGuard` only checks `isAuthenticated()`. Login refuses a suspended or pending user, but somebody who is **already signed in** when an admin suspends them (or whose browser restores the Firebase session) keeps access to every `authGuard` page: orders, rentals, contracts, AI features... Only `roleGuard` checks `isActive()`.

Exact change wanted in `guards.ts`:
```ts
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  if (!auth.isAuthenticated()) return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
  if (!auth.isActive()) return router.createUrlTree(['/auth/login'], { queryParams: { reason: 'suspended' } });
  return true;
};
```
(and ideally `AuthService` signs a suspended user out when the profile is loaded).

### C (LOW) — `AuthService` has no `refreshProfile()` and no `changePassword()`
- After "My Profile" saves a new name or avatar, the header still shows the old values until the page is reloaded. A `refreshProfile(): Promise<void>` that reloads the user row and sets `currentProfile` would fix it; my page would call it after saving.
- "My Profile" changes the password by sending the reset e-mail (`resetPassword`). A `changePassword(oldPassword, newPassword)` (re-authenticate, then `updatePassword`) would be a better experience.

### D (HIGH, together with Wadea) — users are not protected in the database
Every signed-in user can write `data/users` (see my request to Wadea, finding A). The simplest fix is to key `data/users` by the Firebase uid, so a rule can compare `$uid === auth.uid`, and to forbid changing `role`, `status` and `companyId` unless the caller is an admin. That changes how `UsersRepository` rows are found (today: by push id and `list({ uid })`). Please decide with Wadea. The e-mail function also needs `.indexOn: ["uid"]` on `data/users` until then.

## Meanwhile
My admin pages (`admin-users`, `admin-companies`) keep working with the current structure.
