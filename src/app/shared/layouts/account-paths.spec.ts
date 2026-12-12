import { describe, expect, it } from 'vitest';
import { isAccountPath } from './account-paths';

describe('isAccountPath', () => {
  it('is true for the customer pages', () => {
    for (const url of ['/dashboard', '/shop/orders', '/shop/orders/o1', '/rentals', '/rentals/r1', '/bookings', '/events', '/products/wishlist', '/account/profile', '/account/addresses?x=1', '/dashboard/']) {
      expect(isAccountPath(url), url).toBe(true);
    }
  });

  it('is false for shopping, rental steps, the event form and public pages', () => {
    for (const url of ['/', '/products', '/products/compare', '/shop/cart', '/shop/checkout', '/shop/confirmation/o1', '/rentals/details/p1', '/rentals/checkout', '/rentals/confirmation/r1', '/events/new', '/venues', '/seller']) {
      expect(isAccountPath(url), url).toBe(false);
    }
  });
});
