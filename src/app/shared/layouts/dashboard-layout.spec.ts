import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { DashboardLayout, SIDEBAR_COLLAPSED_KEY } from './dashboard-layout';
import { iconForPath, shortNavLabel } from './nav-icons';
import { ADMIN_NAV, PROVIDER_NAV, SELLER_NAV } from './nav.generated';

const unread = signal(0);
const startPolling = vi.fn();
const stopPolling = vi.fn();

function createLayout(area: 'seller' | 'provider' | 'admin' = 'seller', logout = vi.fn()) {
  TestBed.configureTestingModule({
    providers: [
      { provide: NotificationService, useValue: { unread, startPolling, stopPolling } },
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { area } } } },
      { provide: AuthService, useValue: { profile: signal({ displayName: 'Rami Haddad' }), logout } },
    ],
  });
  const fixture = TestBed.createComponent(DashboardLayout);
  fixture.detectChanges();
  return fixture;
}

const root = (fixture: ReturnType<typeof createLayout>) => fixture.nativeElement as HTMLElement;
const shell = (fixture: ReturnType<typeof createLayout>) => root(fixture).querySelector('.shell') as HTMLElement;
const click = (fixture: ReturnType<typeof createLayout>, selector: string) => {
  (root(fixture).querySelector(selector) as HTMLElement).click();
  fixture.detectChanges();
};

describe('DashboardLayout sidebar', () => {
  beforeEach(() => localStorage.removeItem(SIDEBAR_COLLAPSED_KEY));

  it('shows the menu of the area and a workspace name that matches it', () => {
    const labels = (area: 'seller' | 'provider' | 'admin') => {
      TestBed.resetTestingModule();
      const fixture = createLayout(area);
      return {
        menu: [...root(fixture).querySelectorAll('.sidebar-nav .nav-label')].map((node) => node.textContent?.trim()),
        workspace: root(fixture).querySelector('.workspace-name')?.textContent?.trim(),
      };
    };
    expect(labels('seller').menu).toEqual(SELLER_NAV.map((item) => shortNavLabel(item.label)));
    expect(labels('provider').menu).toEqual(PROVIDER_NAV.map((item) => shortNavLabel(item.label)));
    expect(labels('admin').menu).toEqual(ADMIN_NAV.map((item) => shortNavLabel(item.label)));
    expect(labels('admin').workspace).toBe('Administration workspace');
    expect(labels('provider').workspace).toBe('Service provider workspace');
  });

  it('shows the VELORA wordmark when expanded', () => {
    const fixture = createLayout();
    expect(shell(fixture).classList.contains('is-rail')).toBe(false);
    expect(root(fixture).querySelector('app-velora-logo.logo-full.wordmark')).not.toBeNull();
  });

  it('puts every link under a title, and shows the person card and the back to VELORA card', () => {
    const fixture = createLayout();
    const titles = [...root(fixture).querySelectorAll('.group-label')].map((node) => node.textContent?.trim());
    expect(titles).toEqual(['Overview', 'Catalog', 'Operations', 'Business']);
    expect(root(fixture).querySelector('.workspace-user')?.textContent?.trim()).toBe('Rami Haddad');
    expect(root(fixture).querySelector('.avatar')?.textContent?.trim()).toBe('R');
    expect(root(fixture).querySelector('a.back-card')?.getAttribute('href')).toBe('/');
  });

  it('collapses into an icon rail, remembers it, and expands again', () => {
    const fixture = createLayout();
    click(fixture, '.collapse-button');
    expect(shell(fixture).classList.contains('is-rail')).toBe(true);
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('true');
    expect(root(fixture).querySelector('.collapse-button')?.getAttribute('aria-label')).toBe('Expand sidebar');
    click(fixture, '.collapse-button');
    expect(shell(fixture).classList.contains('is-rail')).toBe(false);
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('false');
  });

  it('starts collapsed when the person collapsed it last time', () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'true');
    expect(shell(createLayout()).classList.contains('is-rail')).toBe(true);
  });

  it('keeps every link named for screen readers even when the labels are hidden', () => {
    const fixture = createLayout();
    click(fixture, '.collapse-button');
    const names = [...root(fixture).querySelectorAll('.sidebar-nav .nav-link')].map((link) => link.getAttribute('aria-label'));
    expect(names).toEqual(SELLER_NAV.map((item) => item.label));
  });

  it('shows a tooltip with the link name in the rail, and no tooltip when expanded', () => {
    const fixture = createLayout();
    const firstLink = root(fixture).querySelector('.sidebar-nav .nav-link') as HTMLElement;
    firstLink.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(root(fixture).querySelector('.rail-tooltip')).toBeNull();

    click(fixture, '.collapse-button');
    firstLink.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(root(fixture).querySelector('.rail-tooltip')?.textContent?.trim()).toBe(SELLER_NAV[0].label);
    firstLink.dispatchEvent(new Event('mouseleave'));
    fixture.detectChanges();
    expect(root(fixture).querySelector('.rail-tooltip')).toBeNull();
  });

  it('opens the phone drawer with the menu button, and closes it with the close button, the backdrop or Escape', () => {
    const fixture = createLayout();
    expect(root(fixture).querySelector('.backdrop')).toBeNull();
    click(fixture, '.mobile-bar .icon-button');
    expect(shell(fixture).classList.contains('is-drawer-open')).toBe(true);
    click(fixture, '.backdrop');
    expect(shell(fixture).classList.contains('is-drawer-open')).toBe(false);

    click(fixture, '.mobile-bar .icon-button');
    click(fixture, '.close-button');
    expect(shell(fixture).classList.contains('is-drawer-open')).toBe(false);

    click(fixture, '.mobile-bar .icon-button');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(shell(fixture).classList.contains('is-drawer-open')).toBe(false);
  });

  it('logs out through the existing AuthService', () => {
    const logout = vi.fn();
    const fixture = createLayout('seller', logout);
    const logoutButton = [...root(fixture).querySelectorAll('.workspace button.logout')][0] as HTMLElement;
    logoutButton.click();
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('goes to the home page after logging out', async () => {
    const fixture = createLayout('seller', vi.fn().mockResolvedValue(undefined));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const logoutButton = [...root(fixture).querySelectorAll('.workspace button.logout')][0] as HTMLElement;
    logoutButton.click();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith('/');
  });
});

describe('iconForPath', () => {
  it('gives the three dashboard home links the home icon and each page its own icon', () => {
    expect(iconForPath('/seller')).toBe(iconForPath('/admin'));
    expect(iconForPath('/seller/orders')).not.toBe(iconForPath('/seller/reports'));
    expect(iconForPath('/admin/orders-rentals')).toBe(iconForPath('/seller/orders'));
  });

  it('has an icon for every link of every menu (none falls back to the plain circle)', () => {
    const fallback = iconForPath('/seller/something-new');
    for (const item of [...SELLER_NAV, ...PROVIDER_NAV, ...ADMIN_NAV]) {
      expect(iconForPath(item.path), item.path).not.toBe(fallback);
    }
  });
});

describe('dashboard menus', () => {
  it('list the pages in the order of their page numbers, not by the length of the address', () => {
    expect(SELLER_NAV.slice(0, 4).map((item) => item.label)).toEqual(['Dashboard Home', 'Manage Products', 'Manage Rentals', 'Inventory Management']);
    expect(ADMIN_NAV[0].label).toBe('Admin Dashboard Home');
  });
});

describe('dashboard notifications', () => {
  beforeEach(() => {
    unread.set(0);
    startPolling.mockClear();
    stopPolling.mockClear();
  });

  const bellLink = (fixture: ReturnType<typeof createLayout>) => root(fixture).querySelector('a.bell[href="/modules/notifications"]') as HTMLElement;

  it('has a Notifications link that goes to the notification page', () => {
    const fixture = createLayout();
    expect(bellLink(fixture)).not.toBeNull();
    expect(bellLink(fixture).getAttribute('aria-label')).toBe('Notifications');
    expect(bellLink(fixture).querySelector('.nav-badge')).toBeNull();
  });

  it('shows the number of unread notifications and says it to a screen reader', () => {
    unread.set(3);
    const fixture = createLayout();
    expect(bellLink(fixture).querySelector('.nav-badge')?.textContent?.trim()).toBe('3');
    expect(bellLink(fixture).getAttribute('aria-label')).toBe('Notifications, 3 unread');
  });

  it('checks for new notifications while the dashboard is open, and stops when it closes', () => {
    const fixture = createLayout();
    expect(startPolling).toHaveBeenCalledTimes(1);
    fixture.destroy();
    expect(stopPolling).toHaveBeenCalledTimes(1);
  });
});

describe('shortNavLabel', () => {
  it('shortens long page titles for the narrow sidebar', () => {
    expect(shortNavLabel('Manage Products (Admin)')).toBe('Products');
    expect(shortNavLabel('Manage Services & Venues')).toBe('Services & venues');
    expect(shortNavLabel('Admin Dashboard Home')).toBe('Dashboard');
    expect(shortNavLabel('Company Profile Management')).toBe('Profile');
    expect(shortNavLabel('Manage Users')).toBe('Users');
  });

  it('leaves a short title as it is', () => {
    expect(shortNavLabel('Calendar')).toBe('Calendar');
    expect(shortNavLabel('Profile')).toBe('Profile');
  });

  it('keeps every sidebar label short enough for one line', () => {
    for (const item of [...SELLER_NAV, ...PROVIDER_NAV, ...ADMIN_NAV]) {
      expect(shortNavLabel(item.label).length, item.label).toBeLessThanOrEqual(18);
    }
  });
});
