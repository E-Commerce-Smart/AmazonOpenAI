import { Component, signal } from '@angular/core';
import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { CartCountService } from '@core/cart/cart-count.service';
import { NotificationService } from '@core/notifications';
import { PublicLayout } from './public-layout';

function createLayout(profile: { role: string; displayName: string } | null, cartCount = 0) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: CartCountService, useValue: { count: signal(cartCount) } }, { provide: NotificationService, useValue: { unread: signal(0), startPolling: () => undefined, stopPolling: () => undefined } }, { provide: AuthService, useValue: { isAuthenticated: () => profile !== null, profile: () => profile, logout: () => undefined } }],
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

  it('gives a customer only the dashboard and the profile (the other pages are in the customer sidebar)', () => {
    const labels = openMySpace(createLayout({ role: 'customer', displayName: 'Lina' }));
    expect(labels).toEqual(['Dashboard', 'My profile']);
  });

  it('gives a company, provider and admin their own dashboard and the profile', () => {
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
      providers: [provideRouter([]), { provide: CartCountService, useValue: { count: signal(0) } }, { provide: NotificationService, useValue: { unread: signal(0), startPolling: () => undefined, stopPolling: () => undefined } }, { provide: AuthService, useValue: { isAuthenticated: () => false, profile: () => null, logout: () => undefined } }],
    });
    const fixture = TestBed.createComponent(PublicLayout);
    fixture.detectChanges();
    expect((await fixture.getDeferBlocks()).length).toBe(1);
    expect(fixture.nativeElement.querySelector('app-customer-support-chat')).toBeNull();
  });
});

describe('PublicLayout language and currency', () => {
  it('puts both pickers in the navbar for a visitor and for a logged-in person', () => {
    for (const profile of [null, { role: 'customer', displayName: 'Lina' }]) {
      TestBed.resetTestingModule();
      const fixture = createLayout(profile);
      const header = fixture.nativeElement.querySelector('.site-header') as HTMLElement;
      expect(header.querySelector('select[aria-label="Language"]')).not.toBeNull();
      expect(header.querySelector('select[aria-label="Currency"]')).not.toBeNull();
    }
  });
});

describe('PublicLayout cart icon', () => {
  const cartLink = (fixture: ReturnType<typeof createLayout>) => fixture.nativeElement.querySelector('a.cart-link') as HTMLAnchorElement;

  it('is always in the header and opens the cart', () => {
    const link = cartLink(createLayout(null));
    expect(link.getAttribute('href')).toBe('/shop/cart');
    expect(link.getAttribute('aria-label')).toBe('Shopping cart');
  });

  it('has no badge when the cart is empty', () => {
    expect(cartLink(createLayout(null)).querySelector('.cart-badge')).toBeNull();
  });

  it('shows how many pieces are in the cart, and says it to screen readers', () => {
    const link = cartLink(createLayout({ role: 'customer', displayName: 'Lina' }, 3));
    expect(link.querySelector('.cart-badge')?.textContent?.trim()).toBe('3');
    expect(link.getAttribute('aria-label')).toBe('Shopping cart, 3 items');
  });

  it('shows 99+ for a very full cart', () => {
    const link = cartLink(createLayout({ role: 'customer', displayName: 'Lina' }, 120));
    expect(link.querySelector('.cart-badge')?.textContent?.trim()).toBe('99+');
    expect(link.getAttribute('aria-label')).toBe('Shopping cart, 120 items');
  });
});

describe('PublicLayout VELORA navbar and footer', () => {
  it('shows the VELORA logo as the home link of the navbar and of the footer', () => {
    const fixture = createLayout(null);
    const links = [...fixture.nativeElement.querySelectorAll('a[aria-label="VELORA home"]')] as HTMLAnchorElement[];
    expect(links).toHaveLength(2);
    expect(links.every((link) => link.getAttribute('href') === '/')).toBe(true);
    // The navbar logo reads VELORA with the V mark as its first letter; the footer has the stacked logo.
    expect(fixture.nativeElement.querySelector('.brand app-velora-logo.letter .monogram')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.footer-logo app-velora-logo.stacked .monogram')).not.toBeNull();
  });

  it('has the icon buttons: search (box and icon), wishlist, cart (and the bell only when logged in)', () => {
    const guest = createLayout(null).nativeElement as HTMLElement;
    const hrefs = [...guest.querySelectorAll('.header-tools a')].map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['/products/search', '/products/search', '/products/wishlist', '/shop/cart']);
    expect(guest.querySelector('app-notification-bell')).toBeNull();
    TestBed.resetTestingModule();
    const member = createLayout({ role: 'customer', displayName: 'Lina' }).nativeElement as HTMLElement;
    expect(member.querySelector('app-notification-bell')).not.toBeNull();
  });

  it('shows Log in and Sign up to a visitor', () => {
    const labels = [...createLayout(null).nativeElement.querySelectorAll('.header-account a')].map((link) => (link as HTMLElement).textContent?.trim());
    expect(labels).toEqual(['Log in', 'Sign up']);
  });

  it('shows About us and Contact us in the main navbar without Plan an event', () => {
    const links = [...createLayout(null).nativeElement.querySelectorAll('.main-nav a')] as HTMLAnchorElement[];
    const destinations = links.map((link) => link.getAttribute('href'));
    expect(destinations).toContain('/about');
    expect(destinations).toContain('/contact');
    expect(destinations).not.toContain('/events');
  });

  it('puts a Log out button at the end of the account menu', () => {
    const fixture = createLayout({ role: 'customer', displayName: 'Lina' });
    openMySpace(fixture);
    expect(fixture.nativeElement.querySelector('.space-menu .menu-logout')?.textContent?.trim()).toBe('Log out');
  });

  it('becomes more solid after the page is scrolled', () => {
    const fixture = createLayout(null);
    const header = fixture.nativeElement.querySelector('.site-header') as HTMLElement;
    expect(header.classList.contains('is-scrolled')).toBe(false);
    Object.defineProperty(window, 'scrollY', { value: 200, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(header.classList.contains('is-scrolled')).toBe(true);
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('shows the real year in the copyright line', () => {
    const fixture = createLayout(null);
    expect(fixture.nativeElement.querySelector('.copyright')?.textContent).toContain(`© ${new Date().getFullYear()} VELORA`);
  });

  it('shows the five "Follow us" icons in order, and none links to an account without an address', () => {
    const footer = createLayout(null).nativeElement.querySelector('.footer-follow') as HTMLElement;
    const names = [...footer.querySelectorAll('.social-link')].map((icon) => icon.getAttribute('aria-label'));
    expect(names).toEqual(['Facebook (coming soon)', 'Instagram (coming soon)', 'X (coming soon)', 'YouTube (coming soon)', 'LinkedIn (coming soon)']);
    expect(footer.querySelector('a.social-link')).toBeNull();
    expect(footer.querySelector('.follow-note')?.textContent?.trim()).toBe('Stay connected with us.');
  });

  it('has five footer columns and the Privacy and Terms words in the bottom bar', () => {
    const element = createLayout(null).nativeElement as HTMLElement;
    expect(element.querySelectorAll('.footer-inner > *')).toHaveLength(5);
    const legal = [...element.querySelectorAll('.footer-bottom-links > *')].map((item) => item.textContent?.trim());
    expect(legal).toEqual(['Privacy Policy', 'Terms of Service']);
  });

  it('scrolls smoothly back to the top from the footer button', () => {
    const element = createLayout(null).nativeElement as HTMLElement;
    const calls: ScrollToOptions[] = [];
    const originalScrollTo = window.scrollTo;
    window.scrollTo = ((options: ScrollToOptions) => calls.push(options)) as typeof window.scrollTo;
    (element.querySelector('.to-top') as HTMLButtonElement).click();
    window.scrollTo = originalScrollTo;
    expect(calls).toEqual([{ top: 0, behavior: 'smooth' }]);
  });
});

describe('PublicLayout customer sidebar', () => {
  @Component({ template: '' })
  class EmptyPage {}

  async function openAt(url: string, profile: { role: string; displayName: string } | null) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: EmptyPage }]),
        { provide: CartCountService, useValue: { count: signal(0) } },
        { provide: NotificationService, useValue: { unread: signal(0), startPolling: () => undefined, stopPolling: () => undefined } },
        { provide: AuthService, useValue: { isAuthenticated: () => profile !== null, profile: () => profile, logout: () => undefined } },
      ],
    });
    await TestBed.inject(Router).navigateByUrl(url);
    const fixture = TestBed.createComponent(PublicLayout);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows next to the customer pages of a logged-in customer', async () => {
    const page = await openAt('/shop/orders', { role: 'customer', displayName: 'Lina Haddad' });
    expect(page.querySelector('app-customer-sidebar')).not.toBeNull();
    expect(page.querySelector('app-customer-sidebar .workspace-user')?.textContent).toContain('Lina');
  });

  it('is not shown on public pages, in the shopping flow, or to a visitor or a seller', async () => {
    const customer = { role: 'customer', displayName: 'Lina' };
    expect((await openAt('/products', customer)).querySelector('app-customer-sidebar')).toBeNull();
    TestBed.resetTestingModule();
    expect((await openAt('/rentals/checkout', customer)).querySelector('app-customer-sidebar')).toBeNull();
    TestBed.resetTestingModule();
    expect((await openAt('/shop/orders', null)).querySelector('app-customer-sidebar')).toBeNull();
    TestBed.resetTestingModule();
    expect((await openAt('/shop/orders', { role: 'company', displayName: 'Rami' })).querySelector('app-customer-sidebar')).toBeNull();
  });
});
