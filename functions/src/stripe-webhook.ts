// OWNER: Eyad (eyad) — the Stripe webhook rules. ONLY here an order becomes "paid" (never in the browser).
// Everything that needs the outside world is given in (`deps`), so the tests use fakes.
import { decodeTargets, isSupportedCurrency, toStripeCharge, type PayableType } from './stripe-rules';
import { verifyStripeSignature } from './stripe-signature';
import type { PayableItem } from './stripe-targets';

/** The payment row written to the `payments` collection (same shape as the entity, `mock: false`). */
export interface StripePaymentRow {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  method: 'card';
  status: 'paid';
  mock: false;
  reference: string;
  targets: Array<{ type: PayableType; id: string }>;
  paidAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDependencies {
  webhookSecret: string;
  nowSeconds: () => number;
  readItem: (type: PayableType, id: string) => Promise<PayableItem | null>;
  /** Saves the payment under its Stripe session id. Returns false when it was already saved (a repeated webhook). */
  savePaymentOnce: (payment: StripePaymentRow) => Promise<boolean>;
  /** Marks one order / rental as paid. Does nothing when it already has a payment. */
  markPaid: (item: PayableItem, paymentId: string, userId: string, nowIso: string) => Promise<void>;
}

export interface WebhookInput {
  method: string;
  signatureHeader: string | undefined;
  /** The EXACT body Stripe sent. The signature only matches the untouched text. */
  rawBody: string;
}

export interface WebhookOutput {
  status: number;
  body: { ok: boolean; result?: string; error?: string };
}

/** The events that mean "the customer paid". */
const PAID_EVENTS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'];

export interface CheckoutSessionObject {
  id?: unknown;
  payment_status?: unknown;
  amount_total?: unknown;
  currency?: unknown;
  metadata?: { userId?: unknown; targets?: unknown } | null;
}

const answer = (status: number, ok: boolean, result?: string, error?: string): WebhookOutput => ({ status, body: { ok, result, error } });

function parseEvent(rawBody: string): { type: string; session: CheckoutSessionObject } | null {
  try {
    const event = JSON.parse(rawBody) as { type?: unknown; data?: { object?: unknown } };
    if (typeof event.type !== 'string' || typeof event.data?.object !== 'object' || event.data.object === null) return null;
    return { type: event.type, session: event.data.object as CheckoutSessionObject };
  } catch {
    return null;
  }
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/** What the money part needs from the outside world (the same three functions in the cloud and in the local server). */
export type SettleDependencies = Pick<WebhookDependencies, 'readItem' | 'savePaymentOnce' | 'markPaid'>;

/**
 * A Checkout session that Stripe says is paid: check it against the database and write the payment ONCE.
 * Used by the webhook (cloud) and by the local test server, so both follow exactly the same rules.
 * Returns a short word that says what happened (never throws for "normal" refusals).
 */
export async function settlePaidSession(session: CheckoutSessionObject, deps: SettleDependencies): Promise<string> {
  if (session.payment_status !== 'paid') return 'not-paid-yet';

  const sessionId = session.id;
  const userId = session.metadata?.userId;
  const targets = decodeTargets(session.metadata?.targets);
  if (typeof sessionId !== 'string' || typeof userId !== 'string' || !targets) return 'ignored';

  const rows = await Promise.all(targets.map((target) => deps.readItem(target.type, target.id)));
  const items = rows.filter((row): row is PayableItem => row !== null && row.userId === userId);
  if (items.length !== targets.length) return 'items-not-found';

  // Stripe sends the same event more than once. If THIS payment already settled everything, there is nothing to write.
  const unfinished = items.filter((item) => item.paymentId !== sessionId);
  if (unfinished.length === 0) return 'already-processed';
  // Paid by another payment (e.g. the mock), cancelled, shipped...: never change it. The log line is for a manual refund.
  if (unfinished.some((item) => !item.isPayable)) {
    console.error('Stripe: an item cannot be paid any more, nothing was written', { sessionId });
    return 'not-payable';
  }

  // What Stripe took must be exactly what the database says (an extra safety net).
  const currency = items[0].currency;
  if (!isSupportedCurrency(currency) || items.some((item) => item.currency !== currency)) return 'currency-mismatch';
  const charges = items.map((item) => toStripeCharge(item.amount, currency));
  const chargeCurrency = charges[0]?.currency.toLowerCase();
  const expected = charges.reduce((sum, charge) => sum + (charge?.amount ?? Number.NaN), 0);
  const sameCurrency = typeof session.currency === 'string' && session.currency.toLowerCase() === chargeCurrency;
  if (!sameCurrency || session.amount_total !== expected) {
    console.error('Stripe: amount or currency does not match the database', { sessionId });
    return 'amount-mismatch';
  }

  const nowIso = new Date().toISOString();
  await deps.savePaymentOnce({
    id: sessionId,
    userId,
    amount: round3(items.reduce((sum, item) => sum + item.amount, 0)),
    currency,
    method: 'card',
    status: 'paid',
    mock: false,
    reference: sessionId,
    targets: items.map((item) => ({ type: item.type, id: item.id })),
    paidAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  // Even for a repeated webhook: it finishes what an earlier, interrupted call did not.
  for (const item of items) await deps.markPaid(item, sessionId, userId, nowIso);
  return 'paid';
}

export async function handleStripeWebhook(input: WebhookInput, deps: WebhookDependencies): Promise<WebhookOutput> {
  if (input.method !== 'POST') return answer(405, false, undefined, 'Use POST.');

  const isGenuine = verifyStripeSignature({ rawBody: input.rawBody, header: input.signatureHeader, secret: deps.webhookSecret, nowSeconds: deps.nowSeconds() });
  if (!isGenuine) return answer(400, false, undefined, 'Invalid signature.');

  const event = parseEvent(input.rawBody);
  if (!event) return answer(400, false, undefined, 'Invalid event.');
  // Other events are fine: answer 200 so Stripe stops sending them.
  if (!PAID_EVENTS.includes(event.type)) return answer(200, true, 'ignored');

  return answer(200, true, await settlePaidSession(event.session, deps));
}
