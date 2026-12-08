# Authentication (`@core/auth`) — owner: Eyad

Firebase Auth proves **who** the person is. Everything else about them (role, status, company) is the MockAPI `users` record, found by `uid`.

## Read the current user (any page)
```ts
private readonly auth = inject(AuthService);
this.auth.profile();         // the MockAPI user, or null
this.auth.role();            // 'customer' | 'company' | 'provider' | 'admin' | null
this.auth.isAuthenticated(); // logged in
this.auth.isActive();        // status === 'active' (company / provider start as 'pending')
await this.auth.whenReady(); // wait until Firebase said who is logged in (guards do this)
```
Logout: `this.auth.logout()`.

## What a page must NEVER do
- No role logic of its own, no writing the `users` collection, no Firebase imports, no passwords or tokens anywhere.
- Never let somebody choose the role `admin`: `AuthService.register` refuses it. Admins are set directly in MockAPI.

## Protect a route
Pages are protected in the (frozen) `app.routes.ts` with `authGuard` or `roleGuard('company', 'provider')` from `@core/auth/guards`.
Need a guard on a route? Send Wadea a request file in `team/requests/` (he owns `app.routes.ts`) and tell Eyad.

## What AuthService does
- `register(...)`: Firebase account + `users` record + (company / provider) a `companies` record with status `pending`. Companies are signed out until an admin approves them. If a step fails, what was already saved is removed.
- `login`, `loginWithGoogle`, `resetPassword`: errors are `AuthError` with a friendly message (`toAuthError`), never raw Firebase codes. Wrong email and wrong password give the same message.
- First Google login creates an active `customer` profile. Pending / suspended / rejected accounts are signed out with a clear reason.

## Not built yet
Fingerprint / Face ID (passkeys). The plan: Mode A first (after a normal login the person enables the device sensor, the passkey is stored with `RealtimeDbService` under `passkeys/<uid>`); Mode B (server-verified, needs a Cloud Function) later. Face recognition by camera is NOT planned (easy to spoof, not the same as Face ID).
