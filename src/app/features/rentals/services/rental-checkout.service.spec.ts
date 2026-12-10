// OWNER: Wadea (wadea) — tests of the rental checkout service.
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { NotificationService } from '@core/notifications';
import { addDays } from '@core/rental-engine';
import { CartsRepository } from '@data/repositories/carts.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { buildRentalLine, type CartLine } from './rental-cart.service';
import {
  RentalCheckoutService,
  RentalUnavailableError,
  rentLinesOf,
  todayAsText,
  totalOf,
  unavailableMessage,
} from './rental-checkout.service';

const today = todayAsText();
const start = addDays(today, 10);
const end = addDays(today, 13);
const address = { recipientName: 'Sami', phone: '0791234567', line1: 'Street 1', city: 'Amman' };

const product = {
  id: 'p1',
  companyId: 'c1',
  name: 'Gold chair',
  images: ['chair.jpg'],
  currency: 'JOD',
  offerType: 'rent',
  status: 'published',
  quantity: { total: 10, sold: 0 },
  rentPriceDaily: 10,
  rentalTerms: { minDays: 1, maxDays: 14, depositAmount: 20, deliveryFee: 5, lateFeePerDay: 4, earlyReturnPolicy: 'prorated', cancellationPolicy: 'Free' },
  availability: { from: today, to: addDays(today, 200), blockedDates: [] },
};

const rentLine = buildRentalLine(product, { startDate: start, endDate: end, quantity: 2 });
const buyLine: CartLine = { lineId: 'b1', itemType: 'product', itemId: 'p9', companyId: 'c1', mode: 'buy', quantity: 1, unitPriceSnapshot: 5, nameSnapshot: 'Table', imageSnapshot: '' };

describe('small helpers', () => {
  it('rentLinesOf keeps only the rent lines and copes with a missing list', () => {
    expect(rentLinesOf([buyLine, rentLine])).toEqual([rentLine]);
    expect(rentLinesOf(undefined)).toEqual([]);
  });

  it('unavailableMessage names the product and the problem', () => {
    const failed = { line: rentLine, product: null, check: { canRent: false, problems: ['Only 1 available on these dates.'], availableUnits: 1, quote: null } };
    expect(unavailableMessage([failed])).toBe('Gold chair: Only 1 available on these dates.');
  });

  it('totalOf adds one field of the quotes', () => {
    const quote = { days: 3, rentCost: 60, deliveryFee: 5, depositAmount: 20, totalDue: 85 };
    const lines = [1, 2].map(() => ({ line: rentLine, product: null, check: { canRent: true, problems: [], availableUnits: 5, quote } }));
    expect(totalOf(lines, 'totalDue')).toBe(170);
  });
});

describe('RentalCheckoutService', () => {
  const cart = { id: 'cart1', userId: 'u1', items: [buyLine, rentLine] };
  const productsGet = vi.fn();
  const rentalsList = vi.fn();
  const rentalsCreate = vi.fn();
  const rentalsUpdate = vi.fn();
  const paymentsCreate = vi.fn();
  const cartsUpdate = vi.fn();
  const notify = vi.fn();
  const notifyCompanyOwner = vi.fn();
  let service: RentalCheckoutService;

  beforeEach(() => {
    notify.mockReset().mockResolvedValue(true);
    notifyCompanyOwner.mockReset().mockResolvedValue(true);
    productsGet.mockReset().mockReturnValue(of(product));
    rentalsList.mockReset().mockReturnValue(of([]));
    rentalsCreate.mockReset().mockImplementation((data) => of({ id: 'r1', ...data }));
    rentalsUpdate.mockReset().mockImplementation((id, changes) => of({ id, ...changes }));
    paymentsCreate.mockReset().mockImplementation((data) => of({ id: 'pay1', ...data }));
    cartsUpdate.mockReset().mockImplementation((id, changes) => of({ id, ...changes }));
    TestBed.configureTestingModule({
      providers: [
        { provide: CartsRepository, useValue: { list: () => of([cart]), update: cartsUpdate } },
        { provide: ProductsRepository, useValue: { get: productsGet } },
        { provide: RentalsRepository, useValue: { list: rentalsList, create: rentalsCreate, update: rentalsUpdate } },
        { provide: PaymentsRepository, useValue: { create: paymentsCreate } },
        { provide: NotificationService, useValue: { notify, notifyCompanyOwner } },
      ],
    });
    service = TestBed.inject(RentalCheckoutService);
  });

  it('loadCart returns the cart of the user, or null when there is none', async () => {
    expect(await service.loadCart('u1')).toBe(cart);
  });

  it('checkLines says a product that disappeared is not available', async () => {
    productsGet.mockReturnValue(of(null));
    const [checked] = await service.checkLines([rentLine]);
    expect(checked.check.canRent).toBe(false);
    expect(checked.check.problems).toEqual(['This product is no longer available.']);
  });

  it('confirm creates a "requested" rental, a mock deposit payment and clears only the rent lines', async () => {
    const rentals = await service.confirm({ cart: cart as never, userId: 'u1', address });

    expect(rentalsCreate).toHaveBeenCalledTimes(1);
    expect(rentalsCreate.mock.calls[0][0]).toMatchObject({
      userId: 'u1',
      productId: 'p1',
      quantity: 2,
      days: 3,
      rentCost: 60,
      deliveryFee: 5,
      depositAmount: 20,
      totalDue: 85,
      status: 'requested',
      delivery: { address },
      return: { dueDate: end, earlyReturn: false },
    });
    expect(paymentsCreate.mock.calls[0][0]).toMatchObject({ amount: 20, method: 'card', mock: true, status: 'paid', targets: [{ type: 'rental', id: 'r1' }] });
    expect(rentalsUpdate).toHaveBeenCalledWith('r1', { paymentId: 'pay1' });
    expect(cartsUpdate).toHaveBeenCalledWith('cart1', { items: [buyLine] });
    expect(rentals[0].paymentId).toBe('pay1');
  });

  it('confirm leaves the rentals unpaid when the deposit is paid on Stripe', async () => {
    const rentals = await service.confirm({ cart: cart as never, userId: 'u1', address, payDepositOnStripe: true });
    expect(rentalsCreate).toHaveBeenCalledTimes(1);
    expect(paymentsCreate).not.toHaveBeenCalled();
    expect(rentalsUpdate).not.toHaveBeenCalled();
    expect(rentals[0].paymentId).toBeUndefined();
    expect(cartsUpdate).toHaveBeenCalledWith('cart1', { items: [buyLine] });
    expect(notify).toHaveBeenCalled();
  });

  it('confirm links the rental to the event of the cart, and leaves an empty event out', async () => {
    await service.confirm({ cart: { ...cart, eventId: 'e1' } as never, userId: 'u1', address });
    expect(rentalsCreate.mock.calls[0][0].eventId).toBe('e1');
    await service.confirm({ cart: { ...cart, eventId: '' } as never, userId: 'u1', address });
    expect(rentalsCreate.mock.calls[1][0].eventId).toBeUndefined();
  });

  it('confirm tells the customer and the company owner about the request', async () => {
    await service.confirm({ cart: cart as never, userId: 'u1', address });
    expect(notify).toHaveBeenCalledWith('u1', 'rental', 'Rental request sent', expect.stringMatching(/RN-/), '/rentals/r1');
    expect(notifyCompanyOwner).toHaveBeenCalledWith('c1', 'rental', 'New rental request', expect.stringMatching(/RN-/), '/seller/rentals');
  });

  it('confirm sends no notification when the dates are taken', async () => {
    rentalsList.mockReturnValue(of([{ productId: 'p1', status: 'approved', startDate: start, endDate: end, quantity: 10 }]));
    await expect(service.confirm({ cart: cart as never, userId: 'u1', address })).rejects.toBeInstanceOf(RentalUnavailableError);
    expect(notify).not.toHaveBeenCalled();
    expect(notifyCompanyOwner).not.toHaveBeenCalled();
  });

  it('confirm creates no payment when the product has no deposit', async () => {
    productsGet.mockReturnValue(of({ ...product, rentalTerms: { ...product.rentalTerms, depositAmount: 0 } }));
    await service.confirm({ cart: cart as never, userId: 'u1', address });
    expect(paymentsCreate).not.toHaveBeenCalled();
    expect(rentalsUpdate).not.toHaveBeenCalled();
  });

  it('confirm refuses, and creates nothing, when the dates were taken in the meantime', async () => {
    rentalsList.mockReturnValue(of([{ quantity: 10, startDate: start, endDate: end, status: 'active' }]));
    await expect(service.confirm({ cart: cart as never, userId: 'u1', address })).rejects.toThrow(RentalUnavailableError);
    await expect(service.confirm({ cart: cart as never, userId: 'u1', address })).rejects.toThrow('Gold chair: This item is not available on these dates.');
    expect(rentalsCreate).not.toHaveBeenCalled();
    expect(paymentsCreate).not.toHaveBeenCalled();
    expect(cartsUpdate).not.toHaveBeenCalled();
  });

  it('confirm refuses a cart without rent lines', async () => {
    await expect(service.confirm({ cart: { ...cart, items: [buyLine] } as never, userId: 'u1', address })).rejects.toThrow('no rentals');
  });
});
