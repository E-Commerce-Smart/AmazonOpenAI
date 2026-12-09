import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { GuestWishlistService } from './guest-wishlist.service';

describe('GuestWishlistService', () => {
  const key = 'marketplace-guest-wishlist';
  beforeEach(() => localStorage.removeItem(key));

  const openWishlist = () => TestBed.runInInjectionContext(() => new GuestWishlistService());

  it('keeps saved products across reloads and removes them without an account', () => {
    const wishlist = openWishlist();
    wishlist.save('1');
    wishlist.save('1');
    wishlist.save('2');
    const reloadedWishlist = openWishlist();
    expect(reloadedWishlist.productIds()).toEqual(['1', '2']);
    reloadedWishlist.remove('1');
    expect(openWishlist().productIds()).toEqual(['2']);
  });

  it('recovers from malformed browser storage', () => {
    localStorage.setItem(key, 'invalid');
    const wishlist = openWishlist();
    expect(wishlist.productIds()).toEqual([]);
    wishlist.save('1');
    expect(openWishlist().productIds()).toEqual(['1']);
  });
});
