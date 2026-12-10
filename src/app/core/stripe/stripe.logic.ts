// OWNER: Eyad (eyad) — plain rules of the browser side of Stripe (no Angular, easy to test).
// The browser never sees a card number and never holds a secret: it only asks OUR server for a Stripe page and goes there.

/** What can be paid with Stripe. */
export type StripeTargetType = 'order' | 'rental';

export interface StripeTarget {
  type: StripeTargetType;
  id: string;
}

export interface StartCheckoutInput {
  /** The orders and/or rentals to pay. The server reads the amounts from the database. */
  targets: StripeTarget[];
  /** A page of OUR site, e.g. '/shop/confirmation'. Stripe adds `session_id=...` to it. */
  successPath: string;
  /** A page of OUR site where the customer lands after pressing "back" on the Stripe page. */
  cancelPath: string;
}

export interface StripeSettings {
  /** Address of the `createCheckoutSession` function. Empty = Stripe is not set up (the mock payment is used). */
  checkoutApiUrl: string;
  /** Optional. Only used to refuse a LIVE key by mistake. */
  publishableKey: string;
}

const STRIPE_CHECKOUT_HOST = 'checkout.stripe.com';

/** Reads the two optional values from the environment file (they do not exist until Wadea adds them). */
export function readStripeSettings(environment: object): StripeSettings {
  const values = environment as Record<string, unknown>;
  const read = (name: string): string => (typeof values[name] === 'string' ? (values[name] as string) : '');
  return { checkoutApiUrl: read('stripeCheckoutApiUrl'), publishableKey: read('stripePublishableKey') };
}

/** Stripe is used only when the function address is real and, if a publishable key is given, it is a TEST key. */
export function isStripeEnabled(settings: StripeSettings): boolean {
  const url = settings.checkoutApiUrl;
  if (url === '' || url.includes('REPLACE_ME')) return false;
  const isSecureOrLocal = url.startsWith('https://') || url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1');
  if (!isSecureOrLocal) return false;
  return settings.publishableKey === '' || settings.publishableKey.startsWith('pk_test_');
}

/** We only ever go to the real Stripe Checkout host: a changed answer must not send the customer somewhere else. */
export function isStripeCheckoutUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === STRIPE_CHECKOUT_HOST;
  } catch {
    return false;
  }
}

/** Reads the answer of the server: the page to open, or a text for the customer. */
export function readCheckoutAnswer(answer: unknown): { url?: string; error?: string } {
  const { url, error } = (typeof answer === 'object' && answer !== null ? answer : {}) as { url?: unknown; error?: unknown };
  if (typeof url === 'string' && isStripeCheckoutUrl(url)) return { url };
  if (typeof error === 'string' && error !== '') return { error };
  return { error: 'The payment page could not be opened.' };
}

/** The `session_id` Stripe put in the address of the return page. Empty when it is missing or looks wrong. */
export function readSessionId(search: string): string {
  const value = new URLSearchParams(search).get('session_id') ?? '';
  return /^cs_(test|live)_[A-Za-z0-9]+$/.test(value) ? value : '';
}

/** Where the small Stripe test server of a developer listens (see README: "Test on your own computer"). */
export const LOCAL_STRIPE_SERVER = 'http://127.0.0.1:4242';

/** True for a page opened from this computer. A deployed site never uses the local test server. */
export function isLocalHostName(hostname: unknown): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

/** The real function address is not set yet (the placeholder or nothing). */
export function isCheckoutApiUnset(settings: StripeSettings): boolean {
  return settings.checkoutApiUrl === '' || settings.checkoutApiUrl.includes('REPLACE_ME');
}
