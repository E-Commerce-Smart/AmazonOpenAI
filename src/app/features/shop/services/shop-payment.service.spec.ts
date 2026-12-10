// OWNER: Wadea (wadea) — tests of the payment service of page #32.
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { FAILURE_RATE, MockPaymentGateway, PAYMENT_DELAY_MS, PaymentFailedError } from './mock-payment-gateway';
import { ShopPaymentService } from './shop-payment.service';

function makeOrder(id: string): Order {
  return {
    id,
    orderNo: `ON-${id}`,
    userId: 'u1',
    items: [{ productId: 'p1', quantity: 2 }],
    totals: { subtotal: 40, deliveryFee: 3, discount: 0, total: 43, currency: 'JOD' },
    status: 'pending',
    statusHistory: [],
  } as unknown as Order;
}

function createService(options: { chargeError?: Error; productError?: boolean } = {}) {
  const charge = vi.fn().mockImplementation(() => (options.chargeError ? Promise.reject(options.chargeError) : Promise.resolve()));
  const createPayment = vi.fn().mockImplementation((payment) => of({ id: 'pay1', ...payment }));
  const updateOrder = vi.fn().mockImplementation((id, changes) => of({ ...makeOrder(id), ...changes }));
  const getOrder = vi.fn().mockImplementation((id: string) => of(makeOrder(id)));
  const getProduct = vi.fn().mockImplementation(() =>
    options.productError ? throwError(() => new Error('offline')) : of({ id: 'p1', quantity: { total: 10, sold: 4 } }),
  );
  const updateProduct = vi.fn().mockReturnValue(of({}));
  const notify = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      { provide: NotificationService, useValue: { notify } },
      { provide: ProductsRepository, useValue: { get: getProduct, update: updateProduct } },
      { provide: MockPaymentGateway, useValue: { charge } },
      { provide: PaymentsRepository, useValue: { create: createPayment } },
      { provide: OrdersRepository, useValue: { get: getOrder, update: updateOrder } },
    ],
  });
  return { service: TestBed.inject(ShopPaymentService), charge, createPayment, updateOrder, getOrder, updateProduct, notify };
}

describe('ShopPaymentService', () => {
  it('tells the customer when the payment was received', async () => {
    const { service, notify } = createService();
    await service.pay({ orders: [makeOrder('o1')], userId: 'u1', method: 'card', forceFail: false });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('u1', 'payment', 'Payment received', expect.stringContaining('43.00 JOD'), '/shop/orders/o1');
  });

  it('links to the list of orders when several orders were paid together', async () => {
    const { service, notify } = createService();
    await service.pay({ orders: [makeOrder('o1'), makeOrder('o2')], userId: 'u1', method: 'card', forceFail: false });
    expect(notify).toHaveBeenCalledWith('u1', 'payment', 'Payment received', expect.any(String), '/shop/orders');
  });

  it('tells the customer when the payment failed, and still shows the error to the page', async () => {
    const { service, notify, createPayment } = createService({ chargeError: new PaymentFailedError() });
    await expect(service.pay({ orders: [makeOrder('o1')], userId: 'u1', method: 'card', forceFail: true })).rejects.toBeInstanceOf(PaymentFailedError);
    expect(createPayment).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('u1', 'payment', 'Payment failed', expect.any(String), '/shop/orders/o1');
  });

  it('finishes the payment even when the notification cannot be saved', async () => {
    const { service, notify } = createService();
    notify.mockResolvedValue(false);
    const result = await service.pay({ orders: [makeOrder('o1')], userId: 'u1', method: 'card', forceFail: false });
    expect(result.payment.id).toBe('pay1');
  });

  it('loads every order of the list', async () => {
    const { service, getOrder } = createService();
    const orders = await service.loadOrders(['o1', 'o2']);
    expect(orders.map((order) => order.id)).toEqual(['o1', 'o2']);
    expect(getOrder).toHaveBeenCalledTimes(2);
  });

  it('pays by card: creates a paid payment and confirms the orders', async () => {
    const { service, charge, createPayment, updateOrder } = createService();
    const result = await service.pay({ orders: [makeOrder('o1'), makeOrder('o2')], userId: 'u1', method: 'card', forceFail: false });
    expect(charge).toHaveBeenCalledWith({ forceFail: false });
    expect(createPayment).toHaveBeenCalledWith(expect.objectContaining({ status: 'paid', mock: true, amount: 86, method: 'card' }));
    expect(createPayment.mock.calls[0][0].reference).toMatch(/^MOCK-/);
    expect(updateOrder).toHaveBeenCalledTimes(2);
    expect(updateOrder).toHaveBeenCalledWith('o1', expect.objectContaining({ status: 'confirmed', paymentId: 'pay1' }));
    expect(result.orders.every((order) => order.status === 'confirmed')).toBe(true);
    expect(result.payment.id).toBe('pay1');
  });

  it('cash on delivery skips the pretend gateway and stays pending', async () => {
    const { service, charge, createPayment } = createService();
    await service.pay({ orders: [makeOrder('o1')], userId: 'u1', method: 'cash-on-delivery', forceFail: true });
    expect(charge).not.toHaveBeenCalled();
    expect(createPayment).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending', method: 'cash-on-delivery' }));
  });

  it('takes the bought units out of the stock', async () => {
    const { service, updateProduct } = createService();
    await service.pay({ orders: [makeOrder('o1'), makeOrder('o2')], userId: 'u1', method: 'card', forceFail: false });
    expect(updateProduct).toHaveBeenCalledTimes(1); // both orders buy product p1
    expect(updateProduct).toHaveBeenCalledWith('p1', { quantity: { total: 10, sold: 8 } });
  });

  it('still finishes a paid order when the stock cannot be updated', async () => {
    const { service } = createService({ productError: true });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const result = await service.pay({ orders: [makeOrder('o1')], userId: 'u1', method: 'card', forceFail: false });
    expect(result.orders[0].status).toBe('confirmed');
  });

  it('does not touch the stock when the payment fails', async () => {
    const { service, updateProduct } = createService({ chargeError: new PaymentFailedError('declined') });
    await expect(service.pay({ orders: [makeOrder('o1')], userId: 'u1', method: 'card', forceFail: false })).rejects.toThrow();
    expect(updateProduct).not.toHaveBeenCalled();
  });

  it('saves nothing when the payment fails', async () => {
    const { service, createPayment, updateOrder } = createService({ chargeError: new PaymentFailedError('declined') });
    await expect(service.pay({ orders: [makeOrder('o1')], userId: 'u1', method: 'wallet', forceFail: false })).rejects.toThrow(PaymentFailedError);
    expect(createPayment).not.toHaveBeenCalled();
    expect(updateOrder).not.toHaveBeenCalled();
  });
});

describe('MockPaymentGateway', () => {
  afterEach(() => vi.useRealTimers());

  it('waits, then succeeds', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const gateway = new MockPaymentGateway();
    let finished = false;
    const charging = gateway.charge({ forceFail: false }).then(() => { finished = true; });
    await vi.advanceTimersByTimeAsync(PAYMENT_DELAY_MS - 1);
    expect(finished).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await charging;
    expect(finished).toBe(true);
  });

  it('fails when forced, and fails for the lowest random numbers', async () => {
    vi.useFakeTimers();
    const gateway = new MockPaymentGateway();
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const forced = expect(gateway.charge({ forceFail: true })).rejects.toThrow(PaymentFailedError);
    await vi.advanceTimersByTimeAsync(PAYMENT_DELAY_MS);
    await forced;

    vi.spyOn(Math, 'random').mockReturnValue(FAILURE_RATE - 0.01);
    const random = expect(gateway.charge({ forceFail: false })).rejects.toThrow(PaymentFailedError);
    await vi.advanceTimersByTimeAsync(PAYMENT_DELAY_MS);
    await random;
  });
});
