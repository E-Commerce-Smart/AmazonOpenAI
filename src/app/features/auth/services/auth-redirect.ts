// OWNER: Eyad (eyad) — where to send somebody after they log in.
import type { User } from '@data/models/user.model';

/** The home page of each role: customer -> /, company / provider -> /seller, admin -> /admin. */
export function roleHomeUrl(role: User['role']): string {
  if (role === 'admin') return '/admin';
  if (role === 'company' || role === 'provider') return '/seller';
  return '/';
}

/**
 * Only accept a returnUrl that stays inside our own app ("/events"), never a full address like "https://evil.com"
 * or "//evil.com". Otherwise a bad link could send people to another website right after they log in.
 */
export function safeReturnUrl(returnUrl: string | null): string | null {
  if (!returnUrl) return null;
  const isInsideApp = returnUrl.startsWith('/') && !returnUrl.startsWith('//') && !returnUrl.startsWith('/\\');
  return isInsideApp ? returnUrl : null;
}
