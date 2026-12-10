// OWNER: Wadea (wadea) — sends a service provider who opens an old /seller link (a saved link, a notification, a profile link) to the same page of /provider.
import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';

/** The seller pages that also exist under /provider (see "reuse" in team/pages.json). */
export const PAGES_SHARED_WITH_PROVIDER = ['services', 'bookings', 'calendar', 'reports', 'profile'];

/** /seller/bookings?x=1 -> 'bookings'; /seller -> ''. */
export function sellerPageOf(url: string): string {
  const path = url.split('?')[0].split('#')[0];
  return path.split('/').filter(Boolean)[1] ?? '';
}

export const providerRedirectGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  if (auth.role() !== 'provider') return true;
  const page = sellerPageOf(state.url);
  return router.createUrlTree(PAGES_SHARED_WITH_PROVIDER.includes(page) ? ['/provider', page] : ['/provider']);
};
