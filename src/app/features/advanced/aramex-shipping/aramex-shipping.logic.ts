// Module #32 Aramex Delivery (mock) — the rules in small pure functions (easy to test).
import type { Order } from '@data/models/order.model';
import type { User } from '@data/models/user.model';

export type Shipment = NonNullable<Order['shipping']>;
export type ShipmentStatus = Shipment['status'];
export type DeliveryMethod = Order['delivery']['method'];

/** What <app-delivery-choice> tells its parent: the method, the price for the order total, and the new shipment. */
export interface DeliveryChoice {
  method: DeliveryMethod;
  price: number;
  shipping: Shipment | null;
}

// ------------------------------------------------------------------ price rules (JOD)

/** Products have no weight field yet, so every item counts the same. A real weight can replace this later. */
export const DEFAULT_ITEM_WEIGHT_KG = 1;
export const MIN_WEIGHT_KG = 1;
/** Up to this weight only the base price of the zone is paid. */
export const INCLUDED_WEIGHT_KG = 5;
export const PRICE_PER_EXTRA_KG = 0.4;

const PRICE_AMMAN = 2.5;
const PRICE_NEAR_AMMAN = 3.5;
const PRICE_FAR = 5;
/** A city we do not know is charged like a far city, so the price is never too low. */
const PRICE_UNKNOWN_CITY = PRICE_FAR;

const NEAR_AMMAN_CITIES = ['zarqa', 'salt', 'madaba', 'irbid', 'jerash', 'ajloun', 'mafraq', 'sahab'];
const FAR_CITIES = ['aqaba', 'maan', 'karak', 'tafilah', 'petra', 'wadi musa'];

export const CURRENCY = 'JOD';

function cityKey(city: string): string {
  return city.trim().toLowerCase();
}

export function zonePrice(city: string): number {
  const key = cityKey(city);
  if (key === 'amman') return PRICE_AMMAN;
  if (NEAR_AMMAN_CITIES.includes(key)) return PRICE_NEAR_AMMAN;
  if (FAR_CITIES.includes(key)) return PRICE_FAR;
  return PRICE_UNKNOWN_CITY;
}

/** The weight of the order: every unit counts DEFAULT_ITEM_WEIGHT_KG. */
export function orderWeightKg(items: Array<{ quantity: number }>): number {
  const units = items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
  return units * DEFAULT_ITEM_WEIGHT_KG;
}

/** The Aramex price in JOD from the city and the weight. Never negative; a missing weight counts as the minimum. */
export function shippingPrice(city: string, weightKg: number): number {
  const weight = Number.isFinite(weightKg) ? Math.max(weightKg, MIN_WEIGHT_KG) : MIN_WEIGHT_KG;
  const extraKg = Math.ceil(Math.max(0, weight - INCLUDED_WEIGHT_KG));
  const price = zonePrice(city) + extraKg * PRICE_PER_EXTRA_KG;
  return Math.round(price * 100) / 100;
}

/** The choice for pick-up is free and has no shipment. */
export function pickupChoice(): DeliveryChoice {
  return { method: 'pickup', price: 0, shipping: null };
}

// ------------------------------------------------------------------ the fake shipment

export const SHIPMENT_STEPS: ShipmentStatus[] = ['created', 'picked-up', 'in-transit', 'out-for-delivery', 'delivered'];

export const STEP_LABELS: Record<ShipmentStatus, string> = {
  created: 'Shipment created',
  'picked-up': 'Picked up by Aramex',
  'in-transit': 'In transit',
  'out-for-delivery': 'Out for delivery',
  delivered: 'Delivered',
};

/** A fake Aramex tracking number (AWB): "AWB" and 10 digits. `random` is a parameter so tests can fix it. */
export function makeTrackingNo(random: () => number = Math.random): string {
  let digits = '';
  for (let position = 0; position < 10; position++) digits += Math.floor(random() * 10);
  return `AWB${digits}`;
}

export function buildShipment(price: number, random: () => number = Math.random): Shipment {
  return { carrier: 'aramex', price, trackingNo: makeTrackingNo(random), status: 'created' };
}

export function deliveryChoice(city: string, weightKg: number, random: () => number = Math.random): DeliveryChoice {
  const price = shippingPrice(city, weightKg);
  return { method: 'delivery', price, shipping: buildShipment(price, random) };
}

/** The status after this one, or null when the parcel is already delivered. */
export function nextStatus(status: ShipmentStatus): ShipmentStatus | null {
  const index = SHIPMENT_STEPS.indexOf(status);
  return SHIPMENT_STEPS[index + 1] ?? null;
}

/** For the timeline: done, current or next. */
export function stepState(step: ShipmentStatus, current: ShipmentStatus): 'done' | 'current' | 'next' {
  const stepIndex = SHIPMENT_STEPS.indexOf(step);
  const currentIndex = SHIPMENT_STEPS.indexOf(current);
  if (stepIndex < currentIndex) return 'done';
  return stepIndex === currentIndex ? 'current' : 'next';
}

// ------------------------------------------------------------------ who can see and move the shipment

/** The company of the order (and the admin) moves the shipment. The customer only follows it. */
export function canManageShipment(order: Order, user: User): boolean {
  if (user.role === 'admin') return true;
  return user.companyId !== undefined && user.companyId === order.companyId;
}

export function canViewShipment(order: Order, user: User): boolean {
  return order.userId === user.id || canManageShipment(order, user);
}

// ------------------------------------------------------------------ notification text

export function trackingLink(order: Order): string {
  return `/modules/aramex-shipping?order=${order.id}`;
}

/** The text for the customer when the status changes. No address or phone: only the order number and the AWB. */
export function statusMessage(order: Order, status: ShipmentStatus): { title: string; body: string } {
  const tracking = order.shipping?.trackingNo ?? '';
  return {
    title: `Your parcel: ${STEP_LABELS[status].toLowerCase()}`,
    body: `Order ${order.orderNo}, Aramex tracking number ${tracking}.`,
  };
}
