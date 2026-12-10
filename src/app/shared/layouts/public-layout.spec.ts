import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { PublicLayout } from './public-layout';

function createLayout(profile: { role: string; displayName: string } | null) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: () => profile !== null, profile: () => profile, logout: () => undefined } }],
  });
  const fixture = TestBed.createComponent(PublicLayout);
  fixture.detectChanges();
  return fixture;
}

function openMySpace(fixture: ReturnType<typeof createLayout>): string[] {
  const toggle = fixture.nativeElement.querySelector('.space-toggle') as HTMLButtonElement;
  toggle.click();
  fixture.detectChanges();
  return [...fixture.nativeElement.querySelectorAll('.space-menu a')].map((link) => (link as HTMLAnchorElement).textContent?.trim() ?? '');
}

describe('PublicLayout "My space" menu', () => {
  it('is not shown to a visitor who is not logged in', () => {
    const fixture = createLayout(null);
    expect(fixture.nativeElement.querySelector('.space-toggle')).toBeNull();
  });

  it('gives a customer the dashboard, cart, orders, rentals, bookings, events and wishlist', () => {
    const labels = openMySpace(createLayout({ role: 'customer', displayName: 'Lina' }));
    expect(labels).toEqual(['Dashboard', 'Cart', 'My orders', 'My rentals', 'My bookings', 'My events', 'Wishlist', 'My profile']);
  });

  it('adds the seller dashboard for a company and the admin dashboard for an admin', () => {
    expect(openMySpace(createLayout({ role: 'company', displayName: 'Rami' }))[0]).toBe('Seller dashboard');
    TestBed.resetTestingModule();
    expect(openMySpace(createLayout({ role: 'provider', displayName: 'Hala' }))[0]).toBe('Provider dashboard');
    TestBed.resetTestingModule();
    expect(openMySpace(createLayout({ role: 'admin', displayName: 'Omar' }))[0]).toBe('Admin dashboard');
  });

  it('closes the menu on Escape', () => {
    const fixture = createLayout({ role: 'customer', displayName: 'Lina' });
    openMySpace(fixture);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.space-menu')).toBeNull();
  });
});

describe('PublicLayout support chat bubble', () => {
  it('is a lazy (deferred) block, so the chat is not part of the first paint', async () => {
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: () => false, profile: () => null, logout: () => undefined } }],
    });
    const fixture = TestBed.createComponent(PublicLayout);
    fixture.detectChanges();
    expect((await fixture.getDeferBlocks()).length).toBe(1);
    expect(fixture.nativeElement.querySelector('app-customer-support-chat')).toBeNull();
  });
});
