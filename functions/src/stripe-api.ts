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
