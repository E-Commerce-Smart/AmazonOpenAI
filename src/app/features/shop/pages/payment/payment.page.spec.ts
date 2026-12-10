// OWNER: Wadea (wadea) — tests of page #32 Payment.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { EmailService } from '@core/email/email.service';
import { StripeService } from '@core/stripe';
import { PaymentFailedError } from '../../services/mock-payment-gateway';
import { ShopPaymentService } from '../../services/shop-payment.service';
import { PaymentPage } from './payment.page';

function makeOrder(id: string, changes: Record<string, unknown> = {}) {
  return {
    id,
    orderNo: `ON-${id}`,
    userId: 'u1',
    contactEmail: 'sam@example.com',
    items: [{ productId: 'p1' }],
    totals: { subtotal: 40, deliveryFee: 3, discount: 0, total: 43, currency: 'JOD' },
    status: 'pending',
    statusHistory: [],
    ...changes,
  };
}

interface Options {
  query?: Record<string, string>;
  orders?: unknown[];
  loadError?: boolean;
  payError?: Error;
  stripeEnabled?: boolean;
  stripeResult?: { ok: boolean; error?: string };
}

async function createPage(options: Options = {}) {
  const query = options.query ?? { order: 'o1,o2' };
  const orders = options.orders ?? [makeOrder('o1'), makeOrder('o2')];
  const pay = vi.fn().mockImplementation((input: { orders: unknown[] }) =>
    options.payError ? Promise.reject(options.payError) : Promise.resolve({ payment: { id: 'pay1' }, orders: input.orders }),
  );
  const send = vi.fn().mockResolvedValue({ ok: true });
  const startCheckout = vi.fn().mockResolvedValue(options.stripeResult ?? { ok: true });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (name: string) => query[name] ?? null } } } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1', email: 'account@example.com' }) } },
      { provide: EmailService, useValue: { send } },
      { provide: StripeService, useValue: { isEnabled: () => options.stripeEnabled ?? false, startCheckout } },
      { provide: ShopPaymentService, useValue: { loadOrders: () => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(orders)), pay } },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(PaymentPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, pay, send, navigate, startCheckout, element: fixture.nativeElement as HTMLElement, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('PaymentPage', () => {
  it('shows the orders, the total and card as the only payment method', async () => {
    const { text } = await createPage();
    expect(text()).toContain('ON-o1');
    expect(text()).toContain('ON-o2');
    expect(text()).toContain('86.00'); // total of both orders
    expect(text()).toContain('Visa / credit card');
    expect(text()).not.toContain('Wallet');
    expect(text()).not.toContain('Cash on delivery');
    expect(text()).not.toContain('Place order');
  });

  it('never asks for card data', async () => {
    const { element } = await createPage();
    expect(element.querySelectorAll('input[type="text"], input[type="number"], input[type="tel"]')).toHaveLength(0);
    expect(element.querySelector('input[autocomplete^="cc-"]')).toBeNull();
  });

  it('shows the empty state without an order in the link', async () => {
    const { text } = await createPage({ query: {}, orders: [] });
    expect(text()).toContain('No order to pay');
  });

  it('shows the error state when the orders cannot be loaded', async () => {
    const { page, text } = await createPage({ loadError: true });
    expect(page.loadError()).toBe('We could not load your order. Please try again.');
    expect(text()).toContain('We could not load your order');
  });

  it('does not offer to pay an order that is already paid', async () => {
    const { page, text, pay } = await createPage({ orders: [makeOrder('o1', { status: 'confirmed', paymentId: 'pay1' })] });
    expect(text()).toContain('This order was already paid.');
    await page.pay();
    expect(pay).not.toHaveBeenCalled();
  });

  it('pays, sends the confirmation emails and opens the confirmation page', async () => {
    const { page, pay, send, navigate } = await createPage();
    await page.pay();
    expect(pay).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', method: 'card', forceFail: false }));
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith({ to: 'sam@example.com', template: 'order-confirmation', data: { orderNo: 'ON-o1', total: 43 } });
    expect(navigate).toHaveBeenCalledWith(['/shop/confirmation', 'o1'], { queryParams: { order: 'o1,o2' } });
  });

  it('offers no choice of method and always says "Pay"', async () => {
    const { text, fixture } = await createPage();
    expect((fixture.nativeElement as HTMLElement).querySelector('input[type="radio"]')).toBeNull();
    expect(text()).toContain('Pay 86.000 JOD');
  });

  it('shows the failure with a retry button and does not leave the page', async () => {
    const { fixture, page, navigate, send, text } = await createPage({ payError: new PaymentFailedError('The payment was declined. Nothing was charged.') });
    await page.pay();
    fixture.detectChanges();
    expect(page.payError()).toBe('The payment was declined. Nothing was charged.');
    expect(text()).toContain('Try again: Pay 86.000 JOD');
    expect(navigate).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(page.isPaying()).toBe(false);
  });

  it('shows a general message for an unexpected error', async () => {
    const { page } = await createPage({ payError: new Error('offline') });
    await page.pay();
    expect(page.payError()).toBe('We could not complete the payment. Please try again.');
  });

  it('forces the first payment to fail with ?fail=1, then lets the retry work', async () => {
    const { page, pay } = await createPage({ query: { order: 'o1', fail: '1' }, orders: [makeOrder('o1')] });
    await page.pay();
    await page.pay();
    expect(pay.mock.calls.map(([input]) => input.forceFail)).toEqual([true, false]);
  });

  it('ignores a second click while the payment is running', async () => {
    const { page, pay } = await createPage();
    page.isPaying.set(true);
    await page.pay();
    expect(pay).not.toHaveBeenCalled();
  });

  describe('with Stripe', () => {
    it('sends a card payment to Stripe and does not run the mock payment', async () => {
      const { page, pay, startCheckout, navigate } = await createPage({ stripeEnabled: true });
      await page.pay();
      expect(startCheckout).toHaveBeenCalledWith({
        targets: [{ type: 'order', id: 'o1' }, { type: 'order', id: 'o2' }],
        successPath: '/shop/confirmation/o1?order=o1,o2',
        cancelPath: '/shop/payment?order=o1,o2',
      });
      expect(pay).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    });

    it('says the card is typed on the Stripe page', async () => {
      const { text } = await createPage({ stripeEnabled: true });
      expect(text()).toContain('Secure payment by Stripe (test mode)');
      expect(text()).toContain("You enter your card on Stripe's page");
      expect(text()).not.toContain('This is a demo shop');
    });

    it('tells the customer that dinars are charged in US dollars on the Stripe page', async () => {
      const { text } = await createPage({ stripeEnabled: true });
      expect(text()).toContain('in US dollars (about 1.41 USD per dinar)');
    });

    it('does not mention dollars without Stripe', async () => {
      const { text } = await createPage({ stripeEnabled: false });
      expect(text()).not.toContain('US dollars');
    });

    it('uses the demo payment by card only when Stripe is not set up', async () => {
      const { page, pay, startCheckout } = await createPage({ stripeEnabled: false });
      await page.pay();
      expect(startCheckout).not.toHaveBeenCalled();
      expect(pay).toHaveBeenCalledWith(expect.objectContaining({ method: 'card' }));
    });

    it('shows the answer of the server when Stripe could not start, and lets the customer try again', async () => {
      const { page, text, fixture } = await createPage({ stripeEnabled: true, stripeResult: { ok: false, error: 'Card payment is not available right now.' } });
      await page.pay();
      fixture.detectChanges();
      expect(page.payError()).toBe('Card payment is not available right now.');
      expect(page.isPaying()).toBe(false);
      expect(text()).toContain('Try again: Pay 86.000 JOD');
    });

    it('uses the mock payment for a card when Stripe is not set up', async () => {
      const { page, pay, startCheckout } = await createPage({ stripeEnabled: false });
      await page.pay();
      expect(startCheckout).not.toHaveBeenCalled();
      expect(pay).toHaveBeenCalledTimes(1);
    });
  });
});
