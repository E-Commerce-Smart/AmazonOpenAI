// OWNER: Eyad (eyad) — the ONE place that talks to Stripe's REST API (plain fetch, no Stripe package).
const STRIPE_API_BASE = 'https://api.stripe.com/v1';

export class StripeApiError extends Error {
  constructor(readonly status: number) {
    // The answer of Stripe is NOT copied into the message: it is never shown to the browser.
    super(`Stripe answered with status ${status}`);
  }
}

export interface StripeCheckoutSession {
  id: string;
  url: string;
}

/** Creates a Stripe-hosted Checkout page. `params` is the form body (Stripe wants form encoding, not JSON). */
export async function createStripeCheckoutSession(
  secretKey: string,
  params: URLSearchParams,
  fetchFunction: typeof fetch = fetch,
): Promise<StripeCheckoutSession> {
  const response = await fetchFunction(`${STRIPE_API_BASE}/checkout/sessions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  if (!response.ok) throw new StripeApiError(response.status);

  const session = (await response.json()) as { id?: unknown; url?: unknown };
  if (typeof session.id !== 'string' || typeof session.url !== 'string') throw new StripeApiError(502);
  return { id: session.id, url: session.url };
}

const SESSION_ID_PATTERN = /^cs_(test|live)_[A-Za-z0-9]{1,200}$/;

/** What we read back from a Checkout session (the same fields the webhook event carries). */
export interface StripeSessionStatus {
  id: string;
  payment_status: string;
  amount_total: number | null;
  currency: string;
  livemode: boolean;
  metadata: { userId?: string; targets?: string };
}

/** Asks Stripe what happened to a Checkout page. Used by the local test server instead of a webhook. */
export async function retrieveStripeCheckoutSession(
  secretKey: string,
  sessionId: string,
  fetchFunction: typeof fetch = fetch,
): Promise<StripeSessionStatus> {
  if (!SESSION_ID_PATTERN.test(sessionId)) throw new StripeApiError(400);
  const response = await fetchFunction(`${STRIPE_API_BASE}/checkout/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  if (!response.ok) throw new StripeApiError(response.status);

  const session = (await response.json()) as Partial<StripeSessionStatus>;
  if (typeof session.id !== 'string' || typeof session.payment_status !== 'string') throw new StripeApiError(502);
  return {
    id: session.id,
    payment_status: session.payment_status,
    amount_total: typeof session.amount_total === 'number' ? session.amount_total : null,
    currency: typeof session.currency === 'string' ? session.currency : '',
    livemode: session.livemode === true,
    metadata: session.metadata ?? {},
  };
}
