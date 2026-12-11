import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { MyDashboardPage } from './my-dashboard.page';

const ORDER = { id: 'o1', orderNo: 'ORD-1001', status: 'shipped', createdAt: '2026-12-01T10:00:00Z', totals: { total: 45, currency: 'JOD' } };
const EVENT = { id: 'e1', name: 'Launch party', status: 'planning', startDate: '2099-01-10', endDate: '2099-01-11' };

const createRemindersOnce = vi.fn();

function setup(options: { orders?: unknown[]; events?: unknown[]; fail?: boolean } = {}) {
  createRemindersOnce.mockReset().mockResolvedValue(0);
  const read = (rows: unknown[]) => ({ list: () => (options.fail ? throwError(() => new Error('network')) : of(rows)) });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: NotificationService, useValue: { createRemindersOnce, unread: signal(0) } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1', displayName: 'Lina Haddad' }), logout: () => Promise.resolve() } },
      { provide: OrdersRepository, useValue: read(options.orders ?? [ORDER]) },
      { provide: RentalsRepository, useValue: read([]) },
      { provide: BookingsRepository, useValue: read([]) },
      { provide: EventsRepository, useValue: read(options.events ?? [EVENT]) },
      { provide: FavoritesRepository, useValue: read([{ id: 'f1' }, { id: 'f2' }]) },
    ],
  });
  return TestBed.createComponent(MyDashboardPage);
}

async function render(fixture: ReturnType<typeof setup>): Promise<HTMLElement> {
  fixture.detectChanges();
  // The page loads through a plain promise, which whenStable() does not wait for: let one timer tick pass.
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('MyDashboardPage', () => {
  it('greets the customer by first name', async () => {
    const page = await render(setup());
    expect(page.querySelector('h1')?.textContent).toMatch(/^Good (morning|afternoon|evening), Lina$/);
  });

  it('shows the counts, the coming-up event and the recent order', async () => {
    const page = await render(setup());
    const numbers = [...page.querySelectorAll('.stat .number')].map((node) => node.textContent?.trim());
    expect(numbers).toEqual(['1', '0', '0', '1', '2']); // orders, rentals, bookings, events, wishlist
    expect(page.textContent).toContain('Launch party');
    expect(page.textContent).toContain('ORD-1001');
  });

  it('shows friendly empty texts for a brand-new customer', async () => {
    const page = await render(setup({ orders: [], events: [] }));
    expect(page.textContent).toContain('Nothing coming up');
    expect(page.textContent).toContain('No orders yet');
  });

  it('links the cards to the full pages', async () => {
    const page = await render(setup());
    const links = [...page.querySelectorAll('a.stat')].map((link) => link.getAttribute('href'));
    expect(links).toEqual(['/shop/orders', '/rentals', '/bookings', '/events', '/products/wishlist']);
  });

  it('shows an error when loading fails', async () => {
    const page = await render(setup({ fail: true }));
    expect(page.textContent).toContain('We could not load your dashboard');
  });

  it('asks for the reminders of the customer once the data is loaded', async () => {
    const unpaidOrder = { ...ORDER, status: 'pending', createdAt: '2020-01-01T10:00:00Z' };
    await render(setup({ orders: [unpaidOrder] }));
    expect(createRemindersOnce).toHaveBeenCalledTimes(1);
    expect(createRemindersOnce).toHaveBeenCalledWith('u1', [expect.objectContaining({ title: 'Payment waiting' })]);
  });

  it('asks for no reminders when loading fails', async () => {
    await render(setup({ fail: true }));
    expect(createRemindersOnce).not.toHaveBeenCalled();
  });
});
