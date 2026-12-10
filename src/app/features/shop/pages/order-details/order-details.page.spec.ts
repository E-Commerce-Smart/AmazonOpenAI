// OWNER: Wadea (wadea) — tests of page #35 Order Details and its rules.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { canCancelOrder, canPayOrder, cancelOrderChanges } from '../../services/order-details.logic';
import { OrderDetailsPage } from './order-details.page';

function makeOrder(changes: Record<string, unknown> = {}): Order {
  return {
    id: 'o1',
    createdAt: '2026-12-09T10:05:00.000Z',
    orderNo: 'ON-1',
    userId: 'u1',
    companyId: 'c1',
    items: [{ productId: 'p1', name: 'Gold chair', imageUrl: '', quantity: 2, unitPrice: 20, lineTotal: 40 }],
    totals: { subtotal: 40, deliveryFee: 3, discount: 0, total: 43, currency: 'JOD' },
    delivery: { address: { recipientName: 'Sam', phone: '0791234567', line1: 'Street 5', city: 'Amman' }, method: 'delivery' },
    status: 'pending',
    statusHistory: [{ status: 'pending', at: '2026-12-09T10:05:00.000Z', byUserId: 'u1' }],
    ...changes,
  } as unknown as Order;
}

describe('order details rules', () => {
  it('can cancel and pay only a pending order without payment', () => {
    expect(canCancelOrder(makeOrder())).toBe(true);
    expect(canPayOrder(makeOrder())).toBe(true);
    for (const status of ['confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'refunded']) {
      expect(canCancelOrder(makeOrder({ status }))).toBe(false);
    }
    expect(canCancelOrder(makeOrder({ paymentId: 'pay1' }))).toBe(false);
    expect(canPayOrder(makeOrder({ paymentId: 'pay1' }))).toBe(false);
  });

  it('cancelling sets the status and adds a history entry', () => {
    const changes = cancelOrderChanges(makeOrder(), 'u1', '2026-12-09T11:00:00.000Z');
    expect(changes.status).toBe('cancelled');
    expect(changes.statusHistory).toHaveLength(2);
    expect(changes.statusHistory[1]).toEqual({ status: 'cancelled', at: '2026-12-09T11:00:00.000Z', byUserId: 'u1' });
  });

  it('refuses to cancel an order that is not pending', () => {
    expect(() => cancelOrderChanges(makeOrder({ status: 'delivered' }), 'u1', 'now')).toThrow('can no longer be cancelled');
  });
});

async function createPage(options: { order?: Order; getError?: boolean; extraError?: boolean; updateError?: boolean } = {}) {
  const order = options.order ?? makeOrder();
  const update = vi.fn().mockImplementation((id, changes) => (options.updateError ? throwError(() => new Error('offline')) : of({ id, ...changes })));
  const notifyCompanyOwner = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: NotificationService, useValue: { notifyCompanyOwner } },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'o1' } } } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: OrdersRepository, useValue: { get: () => (options.getError ? throwError(() => new Error('offline')) : of(order)), update } },
      { provide: CompaniesRepository, useValue: { get: () => (options.extraError ? throwError(() => new Error('offline')) : of({ name: 'Party Rentals' })) } },
      { provide: PaymentsRepository, useValue: { get: () => of({ amount: 43, currency: 'JOD', method: 'card', status: 'paid', reference: 'MOCK-1' }) } },
    ],
  });
  const fixture = TestBed.createComponent(OrderDetailsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  return { fixture, page: fixture.componentInstance, update, element, notifyCompanyOwner, text: () => element.textContent ?? '' };
}

describe('OrderDetailsPage', () => {
  it('shows items, seller, delivery and the timeline', async () => {
    const { text } = await createPage();
    expect(text()).toContain('ON-1');
    expect(text()).toContain('2 × Gold chair');
    expect(text()).toContain('43.00');
    expect(text()).toContain('Party Rentals');
    expect(text()).toContain('Street 5, Amman');
    expect(text()).toContain('2026-12-09 10:05');
  });

  it('shows the payment of a paid order', async () => {
    const { text } = await createPage({ order: makeOrder({ status: 'confirmed', paymentId: 'pay1' }) });
    expect(text()).toContain('MOCK-1');
    expect(text()).not.toContain('Cancel order');
  });

  it('shows the Aramex tracking of an order that has a shipment', async () => {
    const { text } = await createPage({ order: makeOrder({ shipping: { carrier: 'aramex', price: 2.5, trackingNo: 'AWB1234567890', status: 'in-transit' } }) });
    expect(text()).toContain('AWB1234567890');
    expect(text()).toContain('In transit');
  });

  it('shows no tracking box when the order has no shipment', async () => {
    const { text } = await createPage();
    expect(text()).not.toContain('Shipment tracking');
    expect(text()).not.toContain('No shipment yet');
  });

  it('shows pick-up instead of an address', async () => {
    const { text } = await createPage({ order: makeOrder({ delivery: { address: { recipientName: 'Sam', phone: '079', line1: 'Pick-up from the seller', city: '' }, method: 'pickup' } }) });
    expect(text()).toContain('Pick-up from the seller. Contact: Sam');
  });

  it('shows "not found" for the order of someone else', async () => {
    const { page, text } = await createPage({ order: makeOrder({ userId: 'u2' }) });
    expect(page.order()).toBeNull();
    expect(text()).toContain('Order not found');
  });

  it('shows the error state when the order cannot be loaded', async () => {
    const { page, text } = await createPage({ getError: true });
    expect(page.loadError()).toBe('We could not load this order. Please try again.');
    expect(text()).toContain('We could not load this order');
  });

  it('still shows the order when the seller cannot be loaded', async () => {
    const { page, text } = await createPage({ extraError: true });
    expect(page.extraInfoError()).toBe('The seller or payment details could not be loaded.');
    expect(text()).toContain('ON-1');
  });

  it('offers pay now and cancel for a pending order, asking before cancelling', async () => {
    const { page, update, element } = await createPage();
    expect(element.querySelector('a[href="/shop/payment?order=o1"]')).not.toBeNull();
    expect(Array.from(element.querySelectorAll('button')).some((button) => button.textContent?.includes('Cancel order'))).toBe(true);
    page.isAskingCancel.set(true);
    expect(update).not.toHaveBeenCalled(); // nothing happens before the confirm
    await page.cancelOrder();
    expect(update).toHaveBeenCalledWith('o1', expect.objectContaining({ status: 'cancelled' }));
    expect(page.order()?.status).toBe('cancelled');
  });

  it('tells the company owner when the customer cancels the order', async () => {
    const { page, notifyCompanyOwner } = await createPage();
    await page.cancelOrder();
    expect(notifyCompanyOwner).toHaveBeenCalledTimes(1);
    expect(notifyCompanyOwner).toHaveBeenCalledWith('c1', 'order', 'Order cancelled', expect.stringContaining('ON-1'), '/seller/orders');
  });

  it('sends no notification when the cancel could not be saved', async () => {
    const { page, notifyCompanyOwner } = await createPage({ updateError: true });
    await page.cancelOrder();
    expect(page.actionError()).toContain('could not cancel');
    expect(notifyCompanyOwner).not.toHaveBeenCalled();
  });

  it('has no cancel button for a delivered order', async () => {
    const { element } = await createPage({ order: makeOrder({ status: 'delivered', paymentId: 'pay1' }) });
    expect(Array.from(element.querySelectorAll('button')).some((button) => button.textContent?.includes('Cancel order'))).toBe(false);
    expect(element.querySelector('a[href^="/shop/payment"]')).toBeNull();
  });

  it('shows a message and keeps the status when cancelling fails', async () => {
    const { page } = await createPage({ updateError: true });
    await page.cancelOrder();
    expect(page.actionError()).toBe('We could not cancel the order. Please try again.');
    expect(page.order()?.status).toBe('pending');
  });
});
