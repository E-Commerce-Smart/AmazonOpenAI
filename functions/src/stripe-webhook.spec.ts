import { describe, expect, it, vi } from 'vitest';
import { signStripePayload } from './stripe-signature';
import type { PayableItem } from './stripe-targets';
import { handleStripeWebhook, type WebhookDependencies } from './stripe-webhook';

const SECRET = 'whsec_test_secret';
const NOW = 1_800_000_000;
const ORDER: PayableItem = { type: 'order', id: 'o1', userId: 'user-row-1', label: 'Order ORD-1', amount: 42.5, currency: 'JOD', isPayable: true };
const RENTAL: PayableItem = { type: 'rental', id: 'r1', userId: 'user-row-1', label: 'Rental deposit RN-1', amount: 20, currency: 'JOD', isPayable: true };

function eventBody(overrides: Record<string, unknown> = {}, type = 'checkout.session.completed'): string {
  const session = {
    id: 'cs_test_1',
    payment_status: 'paid',
    amount_total: 42500,
    currency: 'jod',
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
    const body = eventBody({ amount_total: 62500, metadata: { userId: 'user-row-1', targets: 'order:o1,rental:r1' } });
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
    expect((await handleStripeWebhook(signed(eventBody({ currency: 'usd' })), deps)).body.result).toBe('amount-mismatch');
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

  it('lets a database failure go up, so the function answers 500 and Stripe retries', async () => {
    const deps = makeDeps([ORDER], { savePaymentOnce: vi.fn().mockRejectedValue(new Error('database down')) });
    await expect(handleStripeWebhook(signed(eventBody()), deps)).rejects.toThrow('database down');
  });
});
