// OWNER: Eyad (eyad) — the createCheckoutSession rules: who may pay what, and what Stripe is asked to charge.
// Everything that needs the outside world is given in (`deps`), so the tests use fakes.
import { RateLimiter } from './rate-limit';
import { encodeTargets, isSupportedCurrency, parseCheckoutRequest, toStripeCharge, type SupportedCurrency } from './stripe-rules';
import type { PayableItem } from './stripe-targets';
import type { PayableType } from './stripe-rules';

export interface CreateSessionDependencies {
  /** Checks the Firebase ID token. Throws when it is not valid. */
  verifyCaller: (token: string) => Promise<{ uid: string }>;
  /** The id of the user row (collection `users`) that belongs to this login. `null` = no profile. */
  findUserId: (uid: string) => Promise<string | null>;
  /** Reads one order or rental. `null` = it does not exist. */
  readItem: (type: PayableType, id: string) => Promise<PayableItem | null>;
  /** Asks Stripe for the Checkout page. */
  createSession: (params: URLSearchParams) => Promise<{ id: string; url: string }>;
  /** Where our site lives, e.g. https://shop.example.com (no slash at the end). */
  appBaseUrl: string;
  rateLimiter: RateLimiter;
}

export interface CreateSessionInput {
  method: string;
  authorizationHeader: string | undefined;
  body: unknown;
}

export interface CreateSessionOutput {
  status: number;
  body: { ok: boolean; url?: string; sessionId?: string; error?: string };
}

function fail(status: number, error: string): CreateSessionOutput {
  return { status, body: { ok: false, error } };
}

function readBearerToken(header: string | undefined): string | undefined {
  if (!header?.startsWith('Bearer ')) return undefined;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : undefined;
}

/** `{CHECKOUT_SESSION_ID}` is replaced by Stripe, so the return page knows which payment to look at. */
function withSessionPlaceholder(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`;
}

export function buildSessionParams(input: {
  items: PayableItem[];
  currency: SupportedCurrency;
  userId: string;
  appBaseUrl: string;
  successPath: string;
  cancelPath: string;
}): URLSearchParams | null {
  const { items, currency, userId, appBaseUrl, successPath, cancelPath } = input;
  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('success_url', withSessionPlaceholder(`${appBaseUrl}${successPath}`));
  params.set('cancel_url', `${appBaseUrl}${cancelPath}`);
  params.set('client_reference_id', userId);
  params.set('metadata[userId]', userId);
  params.set('metadata[targets]', encodeTargets(items));

  for (const [index, item] of items.entries()) {
    const charge = toStripeCharge(item.amount, currency);
    if (charge === null) return null;
    const prefix = `line_items[${index}]`;
    params.set(`${prefix}[quantity]`, '1');
    params.set(`${prefix}[price_data][currency]`, charge.currency.toLowerCase());
    params.set(`${prefix}[price_data][unit_amount]`, String(charge.amount));
    params.set(`${prefix}[price_data][product_data][name]`, item.label);
  }
  return params;
}

/** The whole job of createCheckoutSession: POST only, logged-in users only, only YOUR unpaid items, amounts from the database. */
export async function handleCreateSession(input: CreateSessionInput, deps: CreateSessionDependencies): Promise<CreateSessionOutput> {
  if (input.method !== 'POST') return fail(405, 'Use POST.');

  const token = readBearerToken(input.authorizationHeader);
  if (!token) return fail(401, 'Login required.');

  let uid: string;
  try {
    uid = (await deps.verifyCaller(token)).uid;
  } catch {
    return fail(401, 'Login required.');
  }

  const { request, error } = parseCheckoutRequest(input.body);
  if (!request) return fail(400, error ?? 'Invalid request.');

  const userId = await deps.findUserId(uid);
  if (!userId) return fail(403, 'Your profile was not found.');

  const rows = await Promise.all(request.targets.map((target) => deps.readItem(target.type, target.id)));
  // Not found and "not yours" give the SAME answer, so nobody can find out which ids exist.
  const items = rows.filter((row): row is PayableItem => row !== null && row.userId === userId);
  if (items.length !== request.targets.length) return fail(404, 'We could not find what you want to pay.');
  if (items.some((item) => !item.isPayable)) return fail(409, 'This was already paid or cannot be paid now.');

  const currency = items[0].currency;
  if (!isSupportedCurrency(currency) || items.some((item) => item.currency !== currency)) {
    return fail(400, 'These items use different currencies. Pay them one by one.');
  }

  const params = buildSessionParams({ items, currency, userId, appBaseUrl: deps.appBaseUrl, successPath: request.successPath, cancelPath: request.cancelPath });
  if (!params) return fail(400, 'There is nothing to pay for this item.');

  if (!deps.rateLimiter.tryConsume(uid)) return fail(429, 'Too many attempts, try again later.');

  try {
    const session = await deps.createSession(params);
    return { status: 200, body: { ok: true, url: session.url, sessionId: session.id } };
  } catch {
    // The reason stays in the server log (see stripe-checkout.ts), not in the answer.
    return fail(502, 'The payment page could not be opened.');
  }
}
