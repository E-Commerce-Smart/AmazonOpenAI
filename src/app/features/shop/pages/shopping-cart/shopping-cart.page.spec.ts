// OWNER: Wadea (wadea) — tests of page #30 Shopping Cart.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { addDays } from '@core/rental-engine';
import type { Product } from '@data/models/product.model';
import { buildEntry, type CartLine } from '../../services/cart.logic';
import { ShopCartService, todayAsText } from '../../services/shop-cart.service';
import { ShoppingCartPage } from './shopping-cart.page';

const today = todayAsText();

const product = {
  id: 'p1',
  companyId: 'c1',
  name: 'Gold chair',
  offerType: 'both',
  status: 'published',
  rentPriceDaily: 4,
  currency: 'JOD',
  quantity: { total: 10, sold: 4 }, // 6 in stock
  rentalTerms: { minDays: 1, maxDays: 30, depositAmount: 15, deliveryFee: 5, lateFeePerDay: 2, earlyReturnPolicy: 'no-refund', cancellationPolicy: '' },
  availability: { from: today, to: addDays(today, 90) },
} as unknown as Product;

function buyLine(changes: Partial<CartLine> = {}): CartLine {
  return {
    lineId: 'buy-p1',
    itemType: 'product',
    itemId: 'p1',
    companyId: 'c1',
    mode: 'buy',
    quantity: 2,
    unitPriceSnapshot: 20,
    nameSnapshot: 'Gold chair',
    imageSnapshot: '',
    ...changes,
  };
}

function rentLine(): CartLine {
  return buyLine({ lineId: 'rent-p1', mode: 'rent', rentStart: addDays(today, 5), rentEnd: addDays(today, 8), unitPriceSnapshot: 4 });
}

async function createPage(options: { lines?: CartLine[]; loadCartError?: boolean; saveError?: boolean; events?: { id: string; name: string }[]; eventsError?: boolean; cartEventId?: string } = {}) {
  const saveLines = vi.fn().mockImplementation(() => (options.saveError ? Promise.reject(new Error('offline')) : Promise.resolve()));
  const cartService = {
    loadCart: vi.fn().mockImplementation(() => {
      if (options.loadCartError) return Promise.reject(new Error('offline'));
      return Promise.resolve(options.lines ? { id: 'cart1', userId: 'u1', items: options.lines, eventId: options.cartEventId } : null);
    }),
    // Same logic as the real service, but the product comes from the test.
    loadEntries: vi.fn().mockImplementation((lines: CartLine[]) =>
      Promise.resolve(lines.map((line) => buildEntry({ line, product, productRentals: [], today }))),
    ),
    saveLines,
    loadMyEvents: vi.fn().mockImplementation(() => (options.eventsError ? Promise.reject(new Error('offline')) : Promise.resolve(options.events ?? []))),
    saveEvent: vi.fn().mockImplementation(() => (options.saveError ? Promise.reject(new Error('offline')) : Promise.resolve())),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: ShopCartService, useValue: cartService },
    ],
  });
  const fixture = TestBed.createComponent(ShoppingCartPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  return { fixture, page: fixture.componentInstance, cartService, saveLines, element, text: () => element.textContent ?? '' };
}

describe('ShoppingCartPage', () => {
  it('shows purchases and rentals with their totals', async () => {
    const { text } = await createPage({ lines: [buyLine(), rentLine()] });
    expect(text()).toContain('Purchases');
    expect(text()).toContain('Rentals');
    expect(text()).toContain('Gold chair');
    expect(text()).toContain('40.00'); // 2 x 20 purchase subtotal
    expect(text()).toContain('24.00'); // 2 chairs x 4 x 3 days rent
    expect(text()).toContain('44.00'); // rent + delivery 5 + deposit 15
  });

  it('shows the empty state when there is no cart or no line', async () => {
    const noCart = await createPage({});
    expect(noCart.text()).toContain('Your cart is empty');
    TestBed.resetTestingModule();
    const noLines = await createPage({ lines: [] });
    expect(noLines.text()).toContain('Your cart is empty');
  });

  it('shows the error state when the cart cannot be loaded', async () => {
    const { page, text } = await createPage({ loadCartError: true });
    expect(page.loadError()).toBe('We could not load your cart. Please try again.');
    expect(text()).toContain('We could not load your cart');
  });

  it('puts the AI shopping assistant slot under the lines', async () => {
    const { element } = await createPage({ lines: [buyLine()] });
    expect(element.querySelector('app-ai-slot')).not.toBeNull();
  });

  it('saves a new quantity and keeps it in the cart', async () => {
    const { page, saveLines } = await createPage({ lines: [buyLine()] });
    await page.changeQuantity(page.entries()[0], 3);
    expect(saveLines).toHaveBeenCalledWith('cart1', [expect.objectContaining({ lineId: 'buy-p1', quantity: 3 })]);
    expect(page.entries()[0].line.quantity).toBe(3);
    expect(page.buySummary().subtotal).toBe(60);
  });

  it('disables the stepper at 1 and at the stock limit', async () => {
    const atOne = await createPage({ lines: [buyLine({ quantity: 1 })] });
    const minus = atOne.element.querySelector('button[aria-label="Decrease quantity"]') as HTMLButtonElement;
    expect(minus.disabled).toBe(true);
    TestBed.resetTestingModule();
    const atLimit = await createPage({ lines: [buyLine({ quantity: 6 })] });
    const plus = atLimit.element.querySelector('button[aria-label="Increase quantity"]') as HTMLButtonElement;
    expect(plus.disabled).toBe(true);
  });

  it('asks before removing, then removes the line', async () => {
    const { page, saveLines } = await createPage({ lines: [buyLine(), rentLine()] });
    page.askRemove(page.entries()[0]);
    expect(saveLines).not.toHaveBeenCalled(); // nothing happens before the confirm
    await page.removeLine();
    expect(saveLines).toHaveBeenCalledWith('cart1', [expect.objectContaining({ lineId: 'rent-p1' })]);
    expect(page.entries().map((entry) => entry.line.lineId)).toEqual(['rent-p1']);
  });

  it('shows the empty state after the last line is removed', async () => {
    const { fixture, page, text } = await createPage({ lines: [buyLine()] });
    page.askRemove(page.entries()[0]);
    await page.removeLine();
    fixture.detectChanges();
    expect(page.entries()).toEqual([]);
    expect(text()).toContain('Your cart is empty');
  });

  it('keeps the old lines and shows a message when saving fails', async () => {
    const { page } = await createPage({ lines: [buyLine()], saveError: true });
    await page.changeQuantity(page.entries()[0], 3);
    expect(page.saveError()).toBe('We could not save your cart. Please try again.');
    expect(page.entries()[0].line.quantity).toBe(2);
  });

  it('blocks the checkout of a group that has a problem', async () => {
    const { page, element } = await createPage({ lines: [buyLine({ quantity: 9 }), rentLine()] });
    expect(page.canCheckoutBuy()).toBe(false);
    expect(page.canCheckoutRent()).toBe(true);
    expect((element.textContent ?? '')).toContain('Only 6 in stock.');
    const checkoutButton = element.querySelector('button.checkout') as HTMLButtonElement;
    expect(checkoutButton.disabled).toBe(true);
    expect(element.querySelector('a[href="/rentals/checkout"]')).not.toBeNull();
    expect(element.querySelector('a[href="/shop/checkout"]')).toBeNull();
  });

  it('links to checkout when everything is fine', async () => {
    const { element } = await createPage({ lines: [buyLine()] });
    expect(element.querySelector('a[href="/shop/checkout"]')).not.toBeNull();
  });

  describe('link to an event', () => {
    const events = [{ id: 'e1', name: 'Wedding' }, { id: 'e2', name: 'Conference' }];

    it('offers the events of the user and shows the saved choice', async () => {
      const { element } = await createPage({ lines: [buyLine()], events, cartEventId: 'e2' });
      const select = element.querySelector('#cart-event') as HTMLSelectElement;
      expect([...select.options].map((option) => option.textContent?.trim())).toEqual(['No event', 'Wedding', 'Conference']);
      expect(select.value).toBe('e2');
    });

    it('shows no event choice when the user has no event', async () => {
      const { element } = await createPage({ lines: [buyLine()], events: [] });
      expect(element.querySelector('#cart-event')).toBeNull();
    });

    it('saves the chosen event on the cart', async () => {
      const { page, cartService } = await createPage({ lines: [buyLine()], events });
      await page.chooseEvent('e1');
      expect(cartService.saveEvent).toHaveBeenCalledWith('cart1', 'e1');
      expect(page.eventId()).toBe('e1');
    });

    it('removes the link with an empty choice', async () => {
      const { page, cartService } = await createPage({ lines: [buyLine()], events, cartEventId: 'e1' });
      await page.chooseEvent('');
      expect(cartService.saveEvent).toHaveBeenCalledWith('cart1', '');
      expect(page.eventId()).toBe('');
    });

    it('keeps the old choice and shows a message when saving fails', async () => {
      const { page } = await createPage({ lines: [buyLine()], events, cartEventId: 'e1', saveError: true });
      await page.chooseEvent('e2');
      expect(page.eventId()).toBe('e1');
      expect(page.saveError()).toBeTruthy();
    });

    it('still shows the cart when the events cannot be read', async () => {
      const { element, page } = await createPage({ lines: [buyLine()], eventsError: true });
      expect(page.loadError()).toBeNull();
      expect(element.querySelector('#cart-event')).toBeNull();
      expect(page.buyEntries()).toHaveLength(1);
    });
  });
});
