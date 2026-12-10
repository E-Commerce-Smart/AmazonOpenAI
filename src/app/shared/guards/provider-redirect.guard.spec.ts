import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type RouterStateSnapshot, type UrlTree } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { providerRedirectGuard, sellerPageOf } from './provider-redirect.guard';

function runGuard(role: string | null, url: string): boolean | string {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), role: () => role } }],
  });
  const result = TestBed.runInInjectionContext(() => providerRedirectGuard({} as never, { url } as RouterStateSnapshot));
  return result as unknown as boolean | string;
}

async function outcome(role: string | null, url: string): Promise<boolean | string> {
  const result = await (runGuard(role, url) as unknown as Promise<boolean | UrlTree>);
  return typeof result === 'boolean' ? result : TestBed.inject(Router).serializeUrl(result);
}

describe('sellerPageOf', () => {
  it('returns the page after /seller, without query or hash', () => {
    expect(sellerPageOf('/seller/bookings?x=1')).toBe('bookings');
    expect(sellerPageOf('/seller')).toBe('');
    expect(sellerPageOf('/seller/profile#top')).toBe('profile');
  });
});

describe('providerRedirectGuard', () => {
  it('lets a company through', async () => {
    expect(await outcome('company', '/seller/products')).toBe(true);
  });

  it('lets an admin through', async () => {
    expect(await outcome('admin', '/seller')).toBe(true);
  });

  it('sends a provider from a shared seller page to the same page of /provider', async () => {
    expect(await outcome('provider', '/seller/profile')).toBe('/provider/profile');
    expect(await outcome('provider', '/seller/bookings?x=1')).toBe('/provider/bookings');
  });

  it('sends a provider from an equipment page (or the seller home) to the provider home', async () => {
    expect(await outcome('provider', '/seller/products')).toBe('/provider');
    expect(await outcome('provider', '/seller')).toBe('/provider');
  });
});
