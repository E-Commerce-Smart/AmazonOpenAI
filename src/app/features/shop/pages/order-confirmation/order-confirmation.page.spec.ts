// OWNER: Wadea (wadea) — tests of page #33 Order Confirmation and its small rules.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ShopPaymentService } from '../../services/shop-payment.service';
import { STRIPE_MAX_POLLS, isWaitingForStripe, needsStockReduction, nextSteps, orderIdsOf, ownOrders, paymentNote } from '../../services/order-confirmation.logic';
import { OrderConfirmationPage } from './order-confirmation.page';

function makeOrder(id: string, changes: Record<string, unknown> = {}): Order {
  return {
    id,
    orderNo: `ON-${id}`,
    userId: 'u1',
    paymentId: 'pay1',
    items: [{ productId: 'p1', name: 'Gold chair', imageUrl: '', quantity: 2, unitPrice: 20, lineTotal: 40 }],
    totals: { subtotal: 40, deliveryFee: 3, discount: 0, total: 43, currency: 'JOD' },
    delivery: { address: { recipientName: 'Sam', phone: '0791234567', line1: 'Street 5', city: 'Amman' }, method: 'delivery' },
    status: 'confirmed',
    statusHistory: [],
    ...changes,
  } as unknown as Order;
}

describe('order confirmation rules', () => {
  it('puts the id of the path first and drops repeated ids', () => {
    expect(orderIdsOf('o1', 'o2,o1, o3,')).toEqual(['o1', 'o2', 'o3']);
    expect(orderIdsOf('o1', null)).toEqual(['o1']);
  });

  it('keeps only the orders of the user', () => {
    expect(ownOrders([makeOrder('o1'), makeOrder('o2', { userId: 'u2' })], 'u1').map((order) => order.id)).toEqual(['o1']);
  });

  it('writes one sentence about the payment', () => {
    expect(paymentNote(null)).toBe('');
    expect(paymentNote({ method: 'cash-on-delivery', status: 'pending' } as Payment)).toContain('pay the courier');
    expect(paymentNote({ method: 'card', status: 'paid' } as Payment)).toBe('Your payment was received.');
  });

  it('knows that an order still waits for Stripe\'s webhook', () => {
    expect(isWaitingForStripe([makeOrder('o1', { status: 'pending', paymentId: undefined })])).toBe(true);
    expect(isWaitingForStripe([makeOrder('o1'), makeOrder('o2', { status: 'pending', paymentId: undefined })])).toBe(true);
    expect(isWaitingForStripe([makeOrder('o1')])).toBe(false);
  });

  it('reduces the stock only of a confirmed order that is not marked yet', () => {
    expect(needsStockReduction(makeOrder('o1'))).toBe(true);
    expect(needsStockReduction(makeOrder('o1', { stockReducedAt: '2026-12-10T10:00:00Z' }))).toBe(false);
    expect(needsStockReduction(makeOrder('o1', { status: 'pending' }))).toBe(false);
  });

  it('says where the order goes', () => {
    expect(nextSteps(makeOrder('o1'))[1]).toContain('Street 5, Amman');
    expect(nextSteps(makeOrder('o1', { delivery: { address: {}, method: 'pickup' } }))[1]).toContain('Pick it up');
  });
});

const STRIPE_RETURN = '?session_id=cs_test_a1B2c3';

async function createPage(options: { pathId?: string; query?: string | null; orders?: Record<string, Order>; getError?: boolean; payment?: unknown; returnFromStripe?: boolean; ordersAfterPolls?: Record<string, Order> } = {}) {
  const orders = options.orders ?? { o1: makeOrder('o1'), o2: makeOrder('o2') };
  history.replaceState(null, '', options.returnFromStripe ? `/shop/confirmation/o1${STRIPE_RETURN}` : '/shop/confirmation/o1');
  const finishStripePayment = vi.fn().mockImplementation((paidOrders: Order[]) => Promise.resolve(paidOrders));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ShopPaymentService, useValue: { finishStripePayment } },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: { get: () => options.pathId ?? 'o1' }, queryParamMap: { get: () => (options.query === undefined ? 'o1,o2' : options.query) } } },
      },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: OrdersRepository, useValue: { get: (id: string) => (options.getError ? throwError(() => new Error('offline')) : orders[id] ? of(orders[id]) : throwError(() => new Error('404'))) } },
      { provide: PaymentsRepository, useValue: { get: () => of(options.payment ?? { method: 'card', status: 'paid' }) } },
    ],
  });
  const fixture = TestBed.createComponent(OrderConfirmationPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, finishStripePayment, orders, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('OrderConfirmationPage', () => {
  it('shows number, items, total, delivery and next steps of every order', async () => {
    const { text } = await createPage();
    expect(text()).toContain('ON-o1');
    expect(text()).toContain('ON-o2');
    expect(text()).toContain('2 × Gold chair');
    expect(text()).toContain('43.00');
    expect(text()).toContain('Street 5');
    expect(text()).toContain('What happens next');
    expect(text()).toContain('Your payment was received.');
    expect(text()).toContain('My orders');
    expect(text()).toContain('Thank you, your order is confirmed');
    expect(text()).toContain('View my order');
    expect(text()).toContain('Continue shopping');
  });

  it('links "View my order" to the first order and shows the subtotal', async () => {
    const { fixture, text } = await createPage();
    const link = (fixture.nativeElement as HTMLElement).querySelector('a.primary') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/shop/orders/o1');
    expect(text()).toContain('Subtotal');
    expect(text()).toContain('40.00');
  });

  it('shows a cash on delivery payment note', async () => {
    const { text } = await createPage({ payment: { method: 'cash-on-delivery', status: 'pending' } });
    expect(text()).toContain('pay the courier');
  });

  it('shows "not found" when the order belongs to someone else', async () => {
    const { page, text } = await createPage({ orders: { o1: makeOrder('o1', { userId: 'u2' }) }, query: null });
    expect(page.orders()).toEqual([]);
    expect(text()).toContain('Order not found');
  });

  it('skips an extra order of the list that does not exist', async () => {
    const { page } = await createPage({ orders: { o1: makeOrder('o1') } });
    expect(page.orders().map((order) => order.id)).toEqual(['o1']);
  });

  it('does not show the orders of other users from the list', async () => {
    const { page } = await createPage({ orders: { o1: makeOrder('o1'), o2: makeOrder('o2', { userId: 'u2' }) } });
    expect(page.orders().map((order) => order.id)).toEqual(['o1']);
  });

  it('shows the error state when the order cannot be loaded', async () => {
    const { page, text } = await createPage({ getError: true });
    expect(page.loadError()).toBe('We could not load your order. Please try again.');
    expect(text()).toContain('We could not load your order');
  });

  describe('coming back from Stripe', () => {
    afterEach(() => {
      history.replaceState(null, '', '/');
    });

    it('does nothing special when the customer did not come from Stripe', async () => {
      const { page, finishStripePayment, text } = await createPage();
      expect(finishStripePayment).not.toHaveBeenCalled();
      expect(page.isWaitingForPayment()).toBe(false);
      expect(text()).not.toContain('Waiting for the payment confirmation');
    });

    it('finishes the payment once (stock and notification) when the order is already confirmed', async () => {
      const { finishStripePayment } = await createPage({ returnFromStripe: true });
      expect(finishStripePayment).toHaveBeenCalledTimes(1);
      expect(finishStripePayment).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'o1' })]), 'u1');
    });

    it('waits while the webhook has not confirmed the order, and does not finish yet', async () => {
      const pending = { o1: makeOrder('o1', { status: 'pending', paymentId: undefined }) };
      const { page, finishStripePayment, text, fixture } = await createPage({ returnFromStripe: true, orders: pending, query: null });
      fixture.detectChanges();
      expect(page.isWaitingForPayment()).toBe(true);
      expect(text()).toContain('Waiting for the payment confirmation');
      expect(finishStripePayment).not.toHaveBeenCalled();
      fixture.destroy();
    });

    // The page asks again with a timer. The tests call that step directly, so they do not depend on real or fake clocks.
    type PollingPage = { refreshAfterStripe: () => Promise<void> };

    it('asks again and finishes when the order turns to confirmed', async () => {
      const orders: Record<string, Order> = { o1: makeOrder('o1', { status: 'pending', paymentId: undefined }) };
      const { page, finishStripePayment, fixture } = await createPage({ returnFromStripe: true, orders, query: null });
      expect(page.isWaitingForPayment()).toBe(true);
      orders['o1'] = makeOrder('o1');
      await (page as unknown as PollingPage).refreshAfterStripe();
      fixture.detectChanges();
      expect(page.isWaitingForPayment()).toBe(false);
      expect(finishStripePayment).toHaveBeenCalledTimes(1);
      expect(page.orders()[0].status).toBe('confirmed');
    });

    it('stops after 10 tries and tells the customer where to look', async () => {
      const orders: Record<string, Order> = { o1: makeOrder('o1', { status: 'pending', paymentId: undefined }) };
      const { page, finishStripePayment, text, fixture } = await createPage({ returnFromStripe: true, orders, query: null });
      for (let attempt = 0; attempt < STRIPE_MAX_POLLS; attempt += 1) await (page as unknown as PollingPage).refreshAfterStripe();
      fixture.detectChanges();
      expect(page.isWaitingForPayment()).toBe(false);
      expect(page.hasPaymentTimedOut()).toBe(true);
      expect(text()).toContain('taking longer than usual');
      expect(finishStripePayment).not.toHaveBeenCalled();
      fixture.destroy();
    });

    it('keeps the page and tries again when one check fails', async () => {
      const orders: Record<string, Order> = { o1: makeOrder('o1', { status: 'pending', paymentId: undefined }) };
      const { page, fixture } = await createPage({ returnFromStripe: true, orders, query: null });
      delete orders['o1'];
      await (page as unknown as PollingPage).refreshAfterStripe();
      expect(page.loadError()).toBeNull();
      expect(page.orders()).toHaveLength(1);
      fixture.destroy();
    });
  });
});
