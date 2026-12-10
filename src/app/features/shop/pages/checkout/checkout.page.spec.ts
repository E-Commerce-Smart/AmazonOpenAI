// OWNER: Wadea (wadea) — tests of page #31 Checkout.
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
import { AddressesRepository } from '@data/repositories/addresses.repository';
import { buildEntry, type CartLine } from '../../services/cart.logic';
import { toCheckoutItems } from '../../services/checkout.logic';
import { ShopCartService } from '../../services/shop-cart.service';
import { OrderUnavailableError, ShopCheckoutService } from '../../services/shop-checkout.service';
import { CheckoutPage } from './checkout.page';

const today = '2026-12-09';

const product = {
  id: 'p1',
  companyId: 'c1',
  name: 'Gold chair',
  offerType: 'sale',
  status: 'published',
  salePrice: 20,
  currency: 'JOD',
  quantity: { total: 10, sold: 4 },
} as unknown as Product;

function buyLine(changes: Partial<CartLine> = {}): CartLine {
  return { lineId: 'buy-p1', itemType: 'product', itemId: 'p1', companyId: 'c1', mode: 'buy', quantity: 2, unitPriceSnapshot: 20, nameSnapshot: 'Gold chair', imageSnapshot: '', ...changes };
}

function itemsOf(lines: CartLine[]) {
  return toCheckoutItems(lines.map((line) => buildEntry({ line, product, productRentals: [], today })));
}

interface Options {
  lines?: CartLine[];
  addresses?: unknown[];
  loadError?: boolean;
  placeError?: Error;
}

async function createPage(options: Options = {}) {
  const lines = options.lines ?? [];
  const cart = { id: 'cart1', userId: 'u1', items: lines };
  const placeOrders = vi.fn().mockImplementation(() => (options.placeError ? Promise.reject(options.placeError) : Promise.resolve([{ id: 'o1' }, { id: 'o2' }])));
  const createAddress = vi.fn().mockReturnValue(of({}));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1', displayName: 'Sam', phone: '0791234567', email: 'sam@example.com' }) } },
      { provide: ShopCartService, useValue: { loadCart: () => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(cart)) } },
      { provide: ShopCheckoutService, useValue: { loadItems: () => Promise.resolve(itemsOf(lines)), placeOrders } },
      { provide: AddressesRepository, useValue: { list: () => of(options.addresses ?? []), create: createAddress } },
    ],
  });
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(CheckoutPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, placeOrders, createAddress, navigate, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

const PICKUP = { method: 'pickup', price: 0, shipping: null } as const;

function fillDeliveryAddress(page: CheckoutPage): void {
  page.form.patchValue({ line1: 'Street 5', city: 'Amman' });
}

describe('CheckoutPage', () => {
  it('shows the summary with delivery and the total', async () => {
    const { text } = await createPage({ lines: [buyLine()] });
    expect(text()).toContain('2 × Gold chair');
    expect(text()).toContain('40.00');
    expect(text()).toContain('45.00'); // 40 + Aramex delivery to a city we do not know yet (5)
  });

  it('starts the form with the name, phone and email of the account', async () => {
    const { page } = await createPage({ lines: [buyLine()] });
    expect(page.form.controls.recipientName.value).toBe('Sam');
    expect(page.form.controls.phone.value).toBe('0791234567');
    expect(page.form.controls.email.value).toBe('sam@example.com');
  });

  it('shows the empty state when there is nothing to buy', async () => {
    const { text } = await createPage({ lines: [] });
    expect(text()).toContain('Nothing to check out');
  });

  it('shows the error state when the cart cannot be loaded', async () => {
    const { page, text } = await createPage({ loadError: true });
    expect(page.loadError()).toBe('We could not load your checkout. Please try again.');
    expect(text()).toContain('We could not load your checkout');
  });

  it('sends nothing when the form is invalid', async () => {
    const { page, placeOrders } = await createPage({ lines: [buyLine()] });
    page.form.patchValue({ phone: 'abc', email: 'not-an-email', line1: '', city: '' });
    await page.placeOrder();
    expect(placeOrders).not.toHaveBeenCalled();
    expect(page.form.controls.phone.errors).toEqual({ phone: true });
    expect(page.form.controls.email.errors?.['email']).toBeTruthy();
    expect(page.form.controls.line1.errors?.['required']).toBeTruthy();
  });

  it('creates the orders and opens the payment page with their ids', async () => {
    const { page, placeOrders, navigate } = await createPage({ lines: [buyLine()] });
    fillDeliveryAddress(page);
    await page.placeOrder();
    expect(placeOrders).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', method: 'delivery', details: expect.objectContaining({ line1: 'Street 5', city: 'Amman' }) }));
    expect(navigate).toHaveBeenCalledWith(['/shop/payment'], { queryParams: { order: 'o1,o2' } });
  });

  describe('Aramex delivery', () => {
    it('prices the delivery by city and weight and sends one shipment with every order', async () => {
      const { fixture, page, placeOrders } = await createPage({ lines: [buyLine()] });
      fillDeliveryAddress(page); // Amman, 2 units = 2 kg
      fixture.detectChanges(); // the delivery choice reads the new city and tells the page its price
      expect(page.totalWeightKg()).toBe(2);
      expect(page.totals().deliveryFee).toBe(2.5);
      expect(page.totals().total).toBe(42.5);
      await page.placeOrder();
      const deliveries = placeOrders.mock.calls[0][0].deliveries;
      expect(deliveries).toHaveLength(1);
      expect(deliveries[0].fee).toBe(2.5);
      expect(deliveries[0].shipping).toMatchObject({ carrier: 'aramex', price: 2.5, status: 'created' });
    });

    it('takes no delivery fee and no shipment for pick-up', async () => {
      const { page, placeOrders } = await createPage({ lines: [buyLine()] });
      page.onDeliveryChosen(PICKUP);
      await page.placeOrder();
      expect(placeOrders.mock.calls[0][0].deliveries).toEqual([{ fee: 0, shipping: null }]);
    });
  });

  it('saves a new delivery address for next time', async () => {
    const { page, createAddress } = await createPage({ lines: [buyLine()] });
    fillDeliveryAddress(page);
    await page.placeOrder();
    expect(createAddress).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', line1: 'Street 5', city: 'Amman', isDefault: true }));
  });

  it('pick-up needs no address and costs no delivery', async () => {
    const { fixture, page, placeOrders, createAddress, text } = await createPage({ lines: [buyLine()] });
    page.onDeliveryChosen(PICKUP);
    fixture.detectChanges();
    expect(page.totals().total).toBe(40);
    await page.placeOrder();
    expect(placeOrders).toHaveBeenCalledWith(expect.objectContaining({ method: 'pickup' }));
    expect(createAddress).not.toHaveBeenCalled();
    expect(text()).not.toContain('Save this address');
  });

  it('asks for the address again when the customer goes back to delivery', async () => {
    const { page, placeOrders } = await createPage({ lines: [buyLine()] });
    page.onDeliveryChosen(PICKUP);
    page.onDeliveryChosen({ method: 'delivery', price: 2.5, shipping: null });
    await page.placeOrder();
    expect(placeOrders).not.toHaveBeenCalled();
  });

  it('uses the default saved address', async () => {
    const saved = { id: 'a1', label: 'Home', recipientName: 'Lina', phone: '0797654321', line1: 'Road 9', city: 'Irbid', isDefault: true };
    const { page } = await createPage({ lines: [buyLine()], addresses: [saved] });
    expect(page.form.controls.line1.value).toBe('Road 9');
    expect(page.form.controls.recipientName.value).toBe('Lina');
  });

  it('blocks the order when a line has a problem', async () => {
    const { page, placeOrders, text } = await createPage({ lines: [buyLine({ quantity: 9 })] });
    fillDeliveryAddress(page);
    expect(page.canPlaceOrder()).toBe(false);
    expect(text()).toContain('Only 6 in stock.');
    await page.placeOrder();
    expect(placeOrders).not.toHaveBeenCalled();
  });

  it('shows the refusal of the service and does not navigate', async () => {
    const { page, navigate } = await createPage({ lines: [buyLine()], placeError: new OrderUnavailableError('Gold chair: This product is out of stock.') });
    fillDeliveryAddress(page);
    await page.placeOrder();
    expect(page.placeError()).toBe('Gold chair: This product is out of stock.');
    expect(navigate).not.toHaveBeenCalled();
    expect(page.isSaving()).toBe(false);
  });

  it('shows a general message when saving fails', async () => {
    const { page, navigate } = await createPage({ lines: [buyLine()], placeError: new Error('offline') });
    fillDeliveryAddress(page);
    await page.placeOrder();
    expect(page.placeError()).toBe('We could not create your order. Please try again.');
    expect(navigate).not.toHaveBeenCalled();
  });
});
