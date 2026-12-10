// Tests of module #32 Aramex Delivery (mock).
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import type { User } from '@data/models/user.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { AramexCarrierService } from './aramex-carrier.service';
import {
  PRICE_PER_EXTRA_KG,
  buildShipment,
  canManageShipment,
  canViewShipment,
  deliveryChoice,
  makeTrackingNo,
  nextStatus,
  orderWeightKg,
  shippingPrice,
  statusMessage,
  stepState,
  trackingLink,
  zonePrice,
} from './aramex-shipping.logic';
import { AramexShippingPage } from './aramex-shipping.page';
import { DeliveryChoiceComponent } from './components/delivery-choice.component';
import { ShipmentTrackingComponent } from './components/shipment-tracking.component';

const CUSTOMER = { id: 'u1', role: 'customer' } as unknown as User;
const SELLER = { id: 'u2', role: 'company', companyId: 'c1' } as unknown as User;
const OTHER_SELLER = { id: 'u4', role: 'company', companyId: 'c9' } as unknown as User;
const ADMIN = { id: 'u5', role: 'admin' } as unknown as User;
const STRANGER = { id: 'u3', role: 'customer' } as unknown as User;

function makeOrder(changes: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    orderNo: 'ORD-1',
    userId: 'u1',
    companyId: 'c1',
    items: [{ productId: 'p1', name: 'Chair', imageUrl: '', quantity: 2, unitPrice: 10, lineTotal: 20 }],
    totals: { subtotal: 20, deliveryFee: 2.5, discount: 0, total: 22.5, currency: 'JOD' },
    delivery: { address: { recipientName: 'Omar', phone: '0791234567', line1: 'Street 5', city: 'Amman' }, method: 'delivery' },
    shipping: { carrier: 'aramex', price: 2.5, trackingNo: 'AWB0123456789', status: 'created' },
    status: 'confirmed',
    statusHistory: [],
    ...changes,
  } as Order;
}

describe('aramex-shipping logic', () => {
  it('prices by city zone, and an unknown city is charged like a far one', () => {
    expect(zonePrice('Amman')).toBe(2.5);
    expect(zonePrice('  zarqa ')).toBe(3.5);
    expect(zonePrice('Aqaba')).toBe(5);
    expect(zonePrice('Atlantis')).toBe(5);
  });

  it('adds a price for every started kilogram above the included weight, never goes negative', () => {
    expect(shippingPrice('Amman', 1)).toBe(2.5);
    expect(shippingPrice('Amman', 5)).toBe(2.5);
    expect(shippingPrice('Amman', 5.2)).toBe(2.9); // 1 extra started kilo
    expect(shippingPrice('Amman', 15)).toBe(2.5 + 10 * PRICE_PER_EXTRA_KG);
    expect(shippingPrice('Amman', -3)).toBe(2.5);
    expect(shippingPrice('Amman', Number.NaN)).toBe(2.5);
    expect(shippingPrice('Aqaba', 20)).toBeGreaterThan(shippingPrice('Amman', 20));
  });

  it('counts every unit of the order as one weight unit', () => {
    expect(orderWeightKg([{ quantity: 2 }, { quantity: 3 }])).toBe(5);
    expect(orderWeightKg([{ quantity: -4 }])).toBe(0);
  });

  it('makes a fake AWB of "AWB" and 10 digits, and a new shipment that starts as created', () => {
    expect(makeTrackingNo(() => 0.5)).toBe('AWB5555555555');
    expect(makeTrackingNo()).toMatch(/^AWB\d{10}$/);
    expect(buildShipment(3.5, () => 0)).toEqual({ carrier: 'aramex', price: 3.5, trackingNo: 'AWB0000000000', status: 'created' });
  });

  it('builds the delivery choice with the price and the shipment', () => {
    const choice = deliveryChoice('Zarqa', 2);
    expect(choice.method).toBe('delivery');
    expect(choice.price).toBe(3.5);
    expect(choice.shipping?.price).toBe(3.5);
  });

  it('moves through the statuses in order and stops at delivered', () => {
    expect(nextStatus('created')).toBe('picked-up');
    expect(nextStatus('out-for-delivery')).toBe('delivered');
    expect(nextStatus('delivered')).toBeNull();
    expect(stepState('created', 'in-transit')).toBe('done');
    expect(stepState('in-transit', 'in-transit')).toBe('current');
    expect(stepState('delivered', 'in-transit')).toBe('next');
  });

  it('lets the customer and the company see the shipment, and only the company (or admin) move it', () => {
    const order = makeOrder();
    expect(canViewShipment(order, CUSTOMER)).toBe(true);
    expect(canViewShipment(order, SELLER)).toBe(true);
    expect(canViewShipment(order, STRANGER)).toBe(false);
    expect(canViewShipment(order, OTHER_SELLER)).toBe(false);
    expect(canManageShipment(order, CUSTOMER)).toBe(false);
    expect(canManageShipment(order, SELLER)).toBe(true);
    expect(canManageShipment(order, ADMIN)).toBe(true);
    expect(canManageShipment(order, OTHER_SELLER)).toBe(false);
  });

  it('writes the notification text without address or phone', () => {
    const message = statusMessage(makeOrder(), 'in-transit');
    expect(message.title).toBe('Your parcel: in transit');
    expect(message.body).toContain('ORD-1');
    expect(message.body).toContain('AWB0123456789');
    expect(message.body).not.toContain('0791234567');
    expect(trackingLink(makeOrder())).toBe('/modules/aramex-shipping?order=o1');
  });
});

function createCarrier(options: { updateFails?: boolean; notifySaved?: boolean } = {}) {
  const update = vi.fn().mockImplementation(() => (options.updateFails ? throwError(() => new Error('offline')) : of({})));
  const notify = vi.fn().mockResolvedValue(options.notifySaved ?? true);
  TestBed.configureTestingModule({
    providers: [
      { provide: OrdersRepository, useValue: { update } },
      { provide: NotificationService, useValue: { notify } },
    ],
  });
  return { carrier: TestBed.inject(AramexCarrierService), update, notify };
}

describe('AramexCarrierService', () => {
  it('moves one step, saves it and tells the customer once', async () => {
    const { carrier, update, notify } = createCarrier();
    const moved = await carrier.advance(makeOrder(), 'u2');
    expect(moved?.status).toBe('picked-up');
    expect(update).toHaveBeenCalledWith('o1', { shipping: expect.objectContaining({ status: 'picked-up', trackingNo: 'AWB0123456789' }) });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('u1', 'order', 'Your parcel: picked up by aramex', expect.stringContaining('AWB0123456789'), '/modules/aramex-shipping?order=o1');
  });

  it('does nothing and tells nobody when the parcel is delivered or there is no shipment', async () => {
    const { carrier, update, notify } = createCarrier();
    const delivered = makeOrder({ shipping: { carrier: 'aramex', price: 2.5, trackingNo: 'AWB1', status: 'delivered' } });
    expect(await carrier.advance(delivered, 'u2')).toBeNull();
    expect(await carrier.advance(makeOrder({ shipping: undefined }), 'u2')).toBeNull();
    expect(update).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('does not tell anybody when the save fails, and the error reaches the page', async () => {
    const { carrier, notify } = createCarrier({ updateFails: true });
    await expect(carrier.advance(makeOrder(), 'u2')).rejects.toThrow('offline');
    expect(notify).not.toHaveBeenCalled();
  });

  it('does not tell the customer about their own click', async () => {
    const { carrier, notify } = createCarrier();
    await carrier.advance(makeOrder(), 'u1');
    expect(notify).not.toHaveBeenCalled();
  });

  it('still finishes the step when the notification could not be saved', async () => {
    const { carrier } = createCarrier({ notifySaved: false });
    expect((await carrier.advance(makeOrder(), 'u2'))?.status).toBe('picked-up');
  });
});

describe('DeliveryChoiceComponent', () => {
  function createChoice(city: string, weightKg: number) {
    const fixture = TestBed.createComponent(DeliveryChoiceComponent);
    fixture.componentRef.setInput('city', city);
    fixture.componentRef.setInput('weightKg', weightKg);
    const emitted: Array<{ method: string; price: number; shipping: unknown }> = [];
    fixture.componentInstance.chosen.subscribe((choice) => emitted.push(choice));
    fixture.detectChanges();
    return { fixture, emitted, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
  }

  it('shows the Aramex price for the city and the weight, and pick-up for free', () => {
    const { text } = createChoice('Zarqa', 2);
    expect(text()).toContain('3.5 JOD');
    expect(text()).toContain('Free');
  });

  it('tells the parent the delivery choice at the start and the pick-up choice after the click', async () => {
    const { fixture, emitted } = createChoice('Amman', 1);
    await fixture.whenStable();
    expect(emitted.at(-1)).toMatchObject({ method: 'delivery', price: 2.5 });
    expect((emitted.at(-1)?.shipping as { trackingNo: string }).trackingNo).toMatch(/^AWB\d{10}$/);

    const pickup = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[value="pickup"]');
    pickup?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(emitted.at(-1)).toEqual({ method: 'pickup', price: 0, shipping: null });
  });

  it('keeps the same tracking number while the customer switches the choice', async () => {
    const { fixture, emitted } = createChoice('Amman', 1);
    await fixture.whenStable();
    const first = (emitted.at(-1)?.shipping as { trackingNo: string }).trackingNo;
    fixture.componentInstance.select('pickup');
    fixture.componentInstance.select('delivery');
    fixture.detectChanges();
    await fixture.whenStable();
    expect((emitted.at(-1)?.shipping as { trackingNo: string }).trackingNo).toBe(first);
  });
});

describe('ShipmentTrackingComponent', () => {
  function createTracking(inputs: { order?: Order | null; isLoading?: boolean; error?: string | null }) {
    const fixture = TestBed.createComponent(ShipmentTrackingComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('shows the tracking number and every step of the timeline', () => {
    const text = createTracking({ order: makeOrder() });
    expect(text).toContain('AWB0123456789');
    expect(text).toContain('Shipment created');
    expect(text).toContain('Delivered');
  });

  it('shows the empty state when the order has no shipment', () => {
    expect(createTracking({ order: makeOrder({ shipping: undefined }) })).toContain('No shipment yet');
  });

  it('shows the error state', () => {
    expect(createTracking({ order: null, error: 'We could not load this order.' })).toContain('We could not load this order.');
  });

  it('does not show the timeline while loading', () => {
    expect(createTracking({ order: makeOrder(), isLoading: true })).not.toContain('Shipment created');
  });
});

async function createPage(options: { user?: User; order?: Order; orderId?: string | null; getFails?: boolean; advanceFails?: boolean } = {}) {
  const order = options.order ?? makeOrder();
  const advance = vi.fn().mockImplementation(async (current: Order) => {
    if (options.advanceFails) throw new Error('offline');
    return { ...current.shipping, status: 'picked-up' };
  });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => (options.orderId === undefined ? 'o1' : options.orderId) } } } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => options.user ?? CUSTOMER } },
      { provide: OrdersRepository, useValue: { get: () => (options.getFails ? throwError(() => new Error('offline')) : of(order)) } },
      { provide: AramexCarrierService, useValue: { advance } },
    ],
  });
  const fixture = TestBed.createComponent(AramexShippingPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, advance, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('AramexShippingPage', () => {
  it('shows the tracking of the order to its customer, without a button to move it', async () => {
    const { text } = await createPage();
    expect(text()).toContain('AWB0123456789');
    expect(text()).not.toContain('Mark as');
  });

  it('shows the error state when the order cannot be loaded', async () => {
    const { text } = await createPage({ getFails: true });
    expect(text()).toContain('We could not load this order.');
  });

  it('shows the empty state when there is no order in the link', async () => {
    const { text } = await createPage({ orderId: null });
    expect(text()).toContain('No shipment yet');
  });

  it('refuses a user who is not part of the order', async () => {
    const { text } = await createPage({ user: STRANGER });
    expect(text()).toContain('You cannot see this shipment.');
    expect(text()).not.toContain('AWB0123456789');
  });

  it('lets the company move the parcel one step and shows the new status', async () => {
    const { fixture, page, advance, text } = await createPage({ user: SELLER });
    expect(text()).toContain('Mark as: Picked up by Aramex');
    await page.moveForward();
    fixture.detectChanges();
    expect(advance).toHaveBeenCalledWith(expect.objectContaining({ id: 'o1' }), 'u2');
    expect(page.order()?.shipping?.status).toBe('picked-up');
    expect(text()).toContain('Mark as: In transit');
  });

  it('does not let the customer move the parcel', async () => {
    const { page, advance } = await createPage({ user: CUSTOMER });
    await page.moveForward();
    expect(advance).not.toHaveBeenCalled();
  });

  it('shows an error when the new status cannot be saved', async () => {
    const { fixture, page, text } = await createPage({ user: SELLER, advanceFails: true });
    await page.moveForward();
    fixture.detectChanges();
    expect(text()).toContain('We could not save the new status.');
    expect(page.order()?.shipping?.status).toBe('created');
  });

  it('has no button once the parcel is delivered', async () => {
    const delivered = makeOrder({ shipping: { carrier: 'aramex', price: 2.5, trackingNo: 'AWB1', status: 'delivered' } });
    const { text } = await createPage({ user: SELLER, order: delivered });
    expect(text()).not.toContain('Mark as');
  });
});
