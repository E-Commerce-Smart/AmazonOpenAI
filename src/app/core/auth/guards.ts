// OWNER: Eyad (eyad) — route guards used by the frozen app.routes.ts and every feature's *.routes.ts.
import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import type { User } from '@data/models/user.model';
import { AuthService } from './auth.service';

type UserRole = User['role']; // 'customer' | 'company' | 'provider' | 'admin'

/** Must be logged in. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  return auth.isAuthenticated() ? true : router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
};

/** Must be logged in AND have one of the roles AND (for company/provider) be approved. Admin always passes the role test. */
export const roleGuard = (...roles: UserRole[]): CanActivateFn => async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  if (!auth.isAuthenticated()) return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
  const role = auth.role();
  if (!role || !(roles.includes(role) || role === 'admin')) return router.createUrlTree(['/']);
  if (!auth.isActive()) return router.createUrlTree(['/auth/login'], { queryParams: { reason: 'pending-approval' } });
  return true;
};
