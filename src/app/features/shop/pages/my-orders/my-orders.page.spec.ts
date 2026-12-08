// OWNER: Wadea (wadea) — tests of page #34 My Orders and its small rules.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { ORDER_FILTERS, canPayNow, dayOf, filterOrders } from '../../services/my-orders.logic';
import { MyOrdersPage } from './my-orders.page';

function makeOrder(id: string, changes: Record<string, unknown> = {}): Order {
  return {
    id,
    createdAt: '2026-12-09T10:05:00.000Z',
    orderNo: `ON-${id}`,
    userId: 'u1',
    items: [{ productId: 'p1' }],
    totals: { subtotal: 40, deliveryFee: 3, discount: 0, total: 43, currency: 'JOD' },
    status: 'pending',
    statusHistory: [],
    ...changes,
  } as unknown as Order;
}

describe('my orders rules', () => {
  it('has a filter for every status and "all"', () => {
    expect(ORDER_FILTERS).toEqual(['all', 'pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'refunded']);
  });

  it('filters by status and shows the newest first', () => {
    const orders = [
      makeOrder('old', { createdAt: '2026-12-01T10:00:00.000Z', status: 'delivered' }),
      makeOrder('new', { createdAt: '2026-12-08T10:00:00.000Z', status: 'delivered' }),
      makeOrder('open', { createdAt: '2026-12-05T10:00:00.000Z' }),
    ];
    expect(filterOrders(orders, 'all').map((order) => order.id)).toEqual(['new', 'open', 'old']);
    expect(filterOrders(orders, 'delivered').map((order) => order.id)).toEqual(['new', 'old']);
    expect(filterOrders(orders, 'cancelled')).toEqual([]);
  });

  it('offers "pay now" only for a pending order without payment', () => {
    expect(canPayNow(makeOrder('a'))).toBe(true);
    expect(canPayNow(makeOrder('b', { paymentId: 'pay1' }))).toBe(false);
    expect(canPayNow(makeOrder('c', { status: 'confirmed' }))).toBe(false);
  });

  it('cuts the date out of a date and time', () => {
    expect(dayOf('2026-12-09T10:05:00.000Z')).toBe('2026-12-09');
  });
});

async function createPage(options: { orders?: unknown[]; listResult?: unknown } = {}) {
  const list = vi.fn().mockImplementation(() => options.listResult ?? of(options.orders ?? []));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: OrdersRepository, useValue: { list } },
    ],
  });
  const fixture = TestBed.createComponent(MyOrdersPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, list, element: fixture.nativeElement as HTMLElement, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('MyOrdersPage', () => {
  it('asks only for the orders of the current user', async () => {
    const { list } = await createPage({ orders: [makeOrder('o1')] });
    expect(list).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('lists number, date, total and status with a link to the details', async () => {
    const { text, element } = await createPage({ orders: [makeOrder('o1')] });
    expect(text()).toContain('ON-o1');
    expect(text()).toContain('2026-12-09');
    expect(text()).toContain('43.00');
    expect(text()).toContain('pending');
    expect(element.querySelector('a[href="/shop/orders/o1"]')).not.toBeNull();
  });

  it('filters by status', async () => {
    const { page } = await createPage({ orders: [makeOrder('o1'), makeOrder('o2', { status: 'delivered' })] });
    expect(page.visibleOrders()).toHaveLength(2);
    page.chooseFilter('delivered');
    expect(page.visibleOrders().map((order) => order.id)).toEqual(['o2']);
  });

  it('goes back to the first page when the filter changes', async () => {
    const { page } = await createPage({ orders: [makeOrder('o1')] });
    page.page.set(3);
    page.chooseFilter('pending');
    expect(page.page()).toBe(1);
  });

  it('shows 10 orders per page', async () => {
    const orders = Array.from({ length: 12 }, (_, index) => makeOrder(`o${index}`, { createdAt: `2026-12-${String(index + 1).padStart(2, '0')}T10:00:00.000Z` }));
    const { page } = await createPage({ orders });
    expect(page.pageOrders()).toHaveLength(10);
    page.page.set(2);
    expect(page.pageOrders()).toHaveLength(2);
  });

  it('links a pending order to the payment page', async () => {
    const { element } = await createPage({ orders: [makeOrder('o1')] });
    expect(element.querySelector('a[href="/shop/payment?order=o1"]')).not.toBeNull();
  });

  it('shows the empty state', async () => {
    const { text } = await createPage({ orders: [] });
    expect(text()).toContain('No orders here');
  });

  it('shows the error state when the orders cannot be loaded', async () => {
    const { page, text } = await createPage({ listResult: throwError(() => new Error('offline')) });
    expect(page.loadError()).toBe('We could not load your orders. Please try again.');
    expect(text()).toContain('We could not load your orders');
  });
});
