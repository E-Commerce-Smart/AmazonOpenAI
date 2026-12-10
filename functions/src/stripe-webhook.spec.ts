import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signStripePayload } from './stripe-signature';
import { changesAfterPayment, toPayableItem, type PayableItem } from './stripe-targets';
import { handleStripeWebhook, type StripePaymentRow, type WebhookDependencies } from './stripe-webhook';

const SECRET = 'whsec_test_secret';
const NOW = 1_800_000_000;
const ORDER: PayableItem = { type: 'order', id: 'o1', userId: 'user-row-1', label: 'Order ORD-1', amount: 42.5, currency: 'JOD', isPayable: true, paymentId: '' };
const RENTAL: PayableItem = { type: 'rental', id: 'r1', userId: 'user-row-1', label: 'Rental deposit RN-1', amount: 20, currency: 'JOD', isPayable: true, paymentId: '' };

function eventBody(overrides: Record<string, unknown> = {}, type = 'checkout.session.completed'): string {
  const session = {
    id: 'cs_test_1',
    payment_status: 'paid',
    amount_total: 5994, // 42.5 JOD charged in dollars: 42.5 / 0.709 = 59.94 USD
    currency: 'usd',
    metadata: { userId: 'user-row-1', targets: 'order:o1' },
    ...overrides,
  };
  return JSON.stringify({ type, data: { object: session } });
}

function signed(rawBody: string, timestamp = NOW) {
  return { method: 'POST', rawBody, signatureHeader: `t=${timestamp},v1=${signStripePayload(rawBody, SECRET, timestamp)}` };
}

function makeDeps(items: PayableItem[], overrides: Partial<WebhookDependencies> = {}): WebhookDependencies {
  return {
    webhookSecret: SECRET,
    nowSeconds: () => NOW,
    readItem: vi.fn(async (type, id) => items.find((item) => item.type === type && item.id === id) ?? null),
    savePaymentOnce: vi.fn().mockResolvedValue(true),
    markPaid: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('handleStripeWebhook', () => {
  it('records the payment and marks the order paid after a genuine paid event', async () => {
    const deps = makeDeps([ORDER]);
    const result = await handleStripeWebhook(signed(eventBody()), deps);
    expect(result).toEqual({ status: 200, body: { ok: true, result: 'paid', error: undefined } });

    const payment = (deps.savePaymentOnce as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(payment).toMatchObject({ id: 'cs_test_1', reference: 'cs_test_1', method: 'card', status: 'paid', mock: false, amount: 42.5, currency: 'JOD', userId: 'user-row-1' });
    expect(payment.targets).toEqual([{ type: 'order', id: 'o1' }]);
    expect(deps.markPaid).toHaveBeenCalledWith(ORDER, 'cs_test_1', 'user-row-1', expect.any(String));
  });

  it('pays an order and a rental deposit in one go', async () => {
    const deps = makeDeps([ORDER, RENTAL]);
    const body = eventBody({ amount_total: 8815, metadata: { userId: 'user-row-1', targets: 'order:o1,rental:r1' } });
    expect((await handleStripeWebhook(signed(body), deps)).body.result).toBe('paid');
    expect(deps.markPaid).toHaveBeenCalledTimes(2);
  });

  it('refuses a call with a wrong signature and changes nothing', async () => {
    const deps = makeDeps([ORDER]);
    const forged = { method: 'POST', rawBody: eventBody(), signatureHeader: `t=${NOW},v1=${'0'.repeat(64)}` };
    expect((await handleStripeWebhook(forged, deps)).status).toBe(400);
    expect((await handleStripeWebhook({ ...forged, signatureHeader: undefined }, deps)).status).toBe(400);
    expect(deps.savePaymentOnce).not.toHaveBeenCalled();
    expect(deps.markPaid).not.toHaveBeenCalled();
  });

  it('refuses a body that was changed after signing', async () => {
    const deps = makeDeps([ORDER]);
    const original = signed(eventBody());
    const changed = { ...original, rawBody: eventBody({ amount_total: 1 }) };
    expect((await handleStripeWebhook(changed, deps)).status).toBe(400);
  });

  it('answers 405 for GET', async () => {
    expect((await handleStripeWebhook({ ...signed(eventBody()), method: 'GET' }, makeDeps([ORDER]))).status).toBe(405);
  });

  it('ignores other events and payments that are not paid yet', async () => {
    const deps = makeDeps([ORDER]);
    expect((await handleStripeWebhook(signed(eventBody({}, 'charge.refunded')), deps)).body.result).toBe('ignored');
    expect((await handleStripeWebhook(signed(eventBody({ payment_status: 'unpaid' })), deps)).body.result).toBe('not-paid-yet');
    expect(deps.savePaymentOnce).not.toHaveBeenCalled();
  });

  it('does not mark anything paid when the amount differs from the database', async () => {
    const deps = makeDeps([ORDER]);
    const result = await handleStripeWebhook(signed(eventBody({ amount_total: 100 })), deps);
    expect(result.body.result).toBe('amount-mismatch');
    expect(deps.savePaymentOnce).not.toHaveBeenCalled();
    expect(deps.markPaid).not.toHaveBeenCalled();
  });

  it('does not mark anything paid when the currency differs', async () => {
    const deps = makeDeps([ORDER]);
    expect((await handleStripeWebhook(signed(eventBody({ currency: 'eur' })), deps)).body.result).toBe('amount-mismatch');
    // The dinar is charged in dollars, so a session in dinars is not ours.
    expect((await handleStripeWebhook(signed(eventBody({ currency: 'jod', amount_total: 42500 })), deps)).body.result).toBe('amount-mismatch');
    expect(deps.markPaid).not.toHaveBeenCalled();
  });

  it('does not mark an item of another user', async () => {
    const deps = makeDeps([{ ...ORDER, userId: 'other-user' }]);
    expect((await handleStripeWebhook(signed(eventBody()), deps)).body.result).toBe('items-not-found');
    expect(deps.markPaid).not.toHaveBeenCalled();
  });

  it('ignores a session without our metadata', async () => {
    const deps = makeDeps([ORDER]);
    expect((await handleStripeWebhook(signed(eventBody({ metadata: {} })), deps)).body.result).toBe('ignored');
    expect(deps.savePaymentOnce).not.toHaveBeenCalled();
  });

  it('is safe to receive twice: still finishes the orders, never fails', async () => {
    const deps = makeDeps([ORDER], { savePaymentOnce: vi.fn().mockResolvedValue(false) });
    const result = await handleStripeWebhook(signed(eventBody()), deps);
    expect(result.status).toBe(200);
    expect(deps.markPaid).toHaveBeenCalledTimes(1);
  });

  it('ignores an event when THIS payment already settled the order (a replay)', async () => {
    const deps = makeDeps([{ ...ORDER, isPayable: false, paymentId: 'cs_test_1' }]);
    expect((await handleStripeWebhook(signed(eventBody()), deps)).body.result).toBe('already-processed');
    expect(deps.savePaymentOnce).not.toHaveBeenCalled();
    expect(deps.markPaid).not.toHaveBeenCalled();
  });

  it('writes nothing when the order was already paid by ANOTHER payment (e.g. the mock)', async () => {
    const deps = makeDeps([{ ...ORDER, isPayable: false, paymentId: 'MOCK-PAYMENT-1' }]);
    expect((await handleStripeWebhook(signed(eventBody()), deps)).body.result).toBe('not-payable');
    expect(deps.savePaymentOnce).not.toHaveBeenCalled();
    expect(deps.markPaid).not.toHaveBeenCalled();
  });

  it('writes nothing for an order that is already confirmed or cancelled', async () => {
    const deps = makeDeps([{ ...ORDER, isPayable: false }]);
    expect((await handleStripeWebhook(signed(eventBody()), deps)).body.result).toBe('not-payable');
    expect(deps.savePaymentOnce).not.toHaveBeenCalled();
  });

  it('lets a database failure go up, so the function answers 500 and Stripe retries', async () => {
    const deps = makeDeps([ORDER], { savePaymentOnce: vi.fn().mockRejectedValue(new Error('database down')) });
    await expect(handleStripeWebhook(signed(eventBody()), deps)).rejects.toThrow('database down');
  });
});

// A tiny in-memory database, so we can see what really ends up stored when the SAME event arrives again.
describe('handleStripeWebhook with a stateful database', () => {
  const NOW_ISO = '2026-12-10T10:00:00.000Z';
  let orderRow: Record<string, unknown>;
  let payments: Map<string, StripePaymentRow>;

  function makeStatefulDeps(): WebhookDependencies {
    return {
      webhookSecret: SECRET,
      nowSeconds: () => NOW,
      readItem: async (type, id) => (type === 'order' && id === 'o1' ? toPayableItem('order', 'o1', orderRow) : null),
      savePaymentOnce: async (payment) => {
        if (payments.has(payment.id)) return false;
        payments.set(payment.id, payment);
        return true;
      },
      markPaid: async (item, paymentId, userId) => {
        const changes = changesAfterPayment(item.type, orderRow, paymentId, userId, NOW_ISO);
        if (changes) orderRow = { ...orderRow, ...changes };
      },
    };
  }

  beforeEach(() => {
    payments = new Map();
    orderRow = { userId: 'user-row-1', orderNo: 'ORD-1', status: 'pending', totals: { total: 42.5, currency: 'JOD' }, statusHistory: [] };
  });

  it('makes ONE payment and ONE history entry when the same event arrives three times', async () => {
    const deps = makeStatefulDeps();
    const call = signed(eventBody());
    for (let attempt = 0; attempt < 3; attempt += 1) expect((await handleStripeWebhook(call, deps)).status).toBe(200);

    expect(payments.size).toBe(1);
    expect(payments.get('cs_test_1')).toMatchObject({ id: 'cs_test_1', reference: 'cs_test_1', method: 'card', mock: false, status: 'paid' });
    expect(orderRow['status']).toBe('confirmed');
    expect(orderRow['paymentId']).toBe('cs_test_1');
    expect(orderRow['statusHistory']).toHaveLength(1);
  });

  it('does not flip an order back when a late replay arrives', async () => {
    const deps = makeStatefulDeps();
    await handleStripeWebhook(signed(eventBody()), deps);
    orderRow = { ...orderRow, status: 'shipped' }; // the seller moved on
    await handleStripeWebhook(signed(eventBody()), deps);
    expect(orderRow['status']).toBe('shipped');
    expect(payments.size).toBe(1);
  });

  it('is safe when two deliveries of the same event run at the same time', async () => {
    const deps = makeStatefulDeps();
    const call = signed(eventBody());
    await Promise.all([handleStripeWebhook(call, deps), handleStripeWebhook(call, deps)]);
    expect(payments.size).toBe(1);
    expect(orderRow['statusHistory']).toHaveLength(1);
  });

  it('finishes the order when an earlier call saved the payment but stopped before marking it', async () => {
    const deps = makeStatefulDeps();
    // The first call died after the payment row was saved: the order is still pending.
    await deps.savePaymentOnce({ id: 'cs_test_1', userId: 'user-row-1', amount: 42.5, currency: 'JOD', method: 'card', status: 'paid', mock: false, reference: 'cs_test_1', targets: [{ type: 'order', id: 'o1' }], paidAt: NOW_ISO, createdAt: NOW_ISO, updatedAt: NOW_ISO });
    await handleStripeWebhook(signed(eventBody()), deps);
    expect(payments.size).toBe(1);
    expect(orderRow['status']).toBe('confirmed');
  });

  it('does not touch an order that the mock payment already confirmed', async () => {
    orderRow = { ...orderRow, status: 'confirmed', paymentId: 'MOCK-1' };
    await handleStripeWebhook(signed(eventBody()), makeStatefulDeps());
    expect(payments.size).toBe(0);
    expect(orderRow['paymentId']).toBe('MOCK-1');
  });
});
