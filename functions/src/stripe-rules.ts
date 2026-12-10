// OWNER: Eyad (eyad) — the small, pure rules of the Stripe test-mode payment (no network, easy to test).
// Stripe works in the SMALLEST unit of a currency (cents). This file turns our prices into what Stripe is asked to charge.

/** Our currencies (same list as the `payments` entity). */
export const SUPPORTED_CURRENCIES = ['JOD', 'USD', 'EUR', 'SAR', 'AED'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export function isSupportedCurrency(currency: unknown): currency is SupportedCurrency {
  return typeof currency === 'string' && (SUPPORTED_CURRENCIES as readonly string[]).includes(currency);
}

/**
 * Our shop shows prices in dinars, but a Stripe account can only charge a currency it has a bank account for, and ours
 * cannot charge JOD ("Invalid currency: jod"). The dinar is tied to the US dollar (1 USD = 0.709 JOD), so a dinar price
 * is charged in dollars at that fixed rate. Every other currency of the shop is charged as it is.
 */
export const JOD_PER_USD = 0.709;

/** What Stripe is asked to take: a currency and an amount in its smallest unit (cents). */
export interface StripeCharge {
  currency: 'USD' | 'EUR' | 'SAR' | 'AED';
  amount: number;
}

/** 42.5 JOD -> 5994 USD cents. 12.5 EUR -> 1250 EUR cents. Returns null for a price that cannot be charged. */
export function toStripeCharge(price: number, currency: SupportedCurrency): StripeCharge | null {
  if (!Number.isFinite(price) || price <= 0) return null;
  const charge: StripeCharge =
    currency === 'JOD' ? { currency: 'USD', amount: Math.round((price / JOD_PER_USD) * 100) } : { currency, amount: Math.round(price * 100) };
  return charge.amount > 0 ? charge : null;
}

/** Only TEST keys are accepted. A live key (sk_live_...) is refused, so no real money can ever move. */
export function isTestSecretKey(key: string): boolean {
  return key.startsWith('sk_test_') && key.length > 'sk_test_'.length;
}

/** The address of our site: https, or http only on this computer (localhost). No path, no slash at the end. */
export function isValidBaseUrl(url: string): boolean {
  return /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(url) || /^http:\/\/localhost(:\d+)?$/.test(url);
}

export function isWebhookSecret(secret: string): boolean {
  return secret.startsWith('whsec_') && secret.length > 'whsec_'.length;
}

/** What can be paid through Stripe. Bookings are not part of this first version. */
export type PayableType = 'order' | 'rental';
export const MAX_TARGETS_PER_PAYMENT = 10;

export interface PayableTarget {
  type: PayableType;
  id: string;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
// A path inside our own site: starts with one "/", no second "/", no backslash, no "..", no spaces.
const RETURN_PATH_PATTERN = /^\/(?![/\\])[A-Za-z0-9\-._~!$&'()*+,;=:@%/?#]*$/;
const MAX_PATH_LENGTH = 200;

export function isSafeReturnPath(path: unknown): path is string {
  return typeof path === 'string' && path.length <= MAX_PATH_LENGTH && RETURN_PATH_PATTERN.test(path) && !path.includes('..');
}

export interface CheckoutRequest {
  targets: PayableTarget[];
  successPath: string;
  cancelPath: string;
}

/** Checks the JSON the browser sent. Returns the clean request, or an error text. */
export function parseCheckoutRequest(body: unknown): { request?: CheckoutRequest; error?: string } {
  if (typeof body !== 'object' || body === null) return { error: 'Body must be a JSON object.' };
  const { targets, successPath, cancelPath } = body as Record<string, unknown>;

  if (!Array.isArray(targets) || targets.length === 0) return { error: 'Choose at least one order or rental to pay.' };
  if (targets.length > MAX_TARGETS_PER_PAYMENT) return { error: `You can pay at most ${MAX_TARGETS_PER_PAYMENT} items at once.` };
  if (!isSafeReturnPath(successPath) || !isSafeReturnPath(cancelPath)) return { error: 'Invalid return page.' };

  const cleanTargets: PayableTarget[] = [];
  for (const target of targets) {
    const { type, id } = (target ?? {}) as Record<string, unknown>;
    if ((type !== 'order' && type !== 'rental') || typeof id !== 'string' || !ID_PATTERN.test(id)) {
      return { error: 'Invalid order or rental.' };
    }
    if (cleanTargets.some((existing) => existing.type === type && existing.id === id)) continue;
    cleanTargets.push({ type, id });
  }
  return { request: { targets: cleanTargets, successPath, cancelPath } };
}

/** `order:abc,rental:def` — kept in the Stripe session so the webhook knows what was paid. */
export function encodeTargets(targets: PayableTarget[]): string {
  return targets.map((target) => `${target.type}:${target.id}`).join(',');
}

export function decodeTargets(text: unknown): PayableTarget[] | null {
  if (typeof text !== 'string' || text === '') return null;
  const targets: PayableTarget[] = [];
  for (const part of text.split(',')) {
    const [type, id] = part.split(':');
    if ((type !== 'order' && type !== 'rental') || !id || !ID_PATTERN.test(id)) return null;
    targets.push({ type, id });
  }
  return targets.length > 0 && targets.length <= MAX_TARGETS_PER_PAYMENT ? targets : null;
}
