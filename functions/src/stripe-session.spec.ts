import { describe, expect, it, vi } from 'vitest';
import { RateLimiter } from './rate-limit';
import { buildSessionParams, handleCreateSession, type CreateSessionDependencies } from './stripe-session';
import type { PayableItem } from './stripe-targets';

const ORDER: PayableItem = { type: 'order', id: 'o1', userId: 'user-row-1', label: 'Order ORD-1', amount: 42.5, currency: 'JOD', isPayable: true, paymentId: '' };
const RENTAL: PayableItem = { type: 'rental', id: 'r1', userId: 'user-row-1', label: 'Rental deposit RN-1', amount: 20, currency: 'JOD', isPayable: true, paymentId: '' };
const BODY = { targets: [{ type: 'order', id: 'o1' }], successPath: '/shop/confirmation', cancelPath: '/shop/payment' };

function makeDeps(items: PayableItem[], overrides: Partial<CreateSessionDependencies> = {}): CreateSessionDependencies {
  return {
    verifyCaller: vi.fn().mockResolvedValue({ uid: 'firebase-uid-1' }),
    findUserId: vi.fn().mockResolvedValue('user-row-1'),
    readItem: vi.fn(async (type, id) => items.find((item) => item.type === type && item.id === id) ?? null),
    createSession: vi.fn().mockResolvedValue({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' }),
    appBaseUrl: 'https://shop.web.app',
    rateLimiter: new RateLimiter(),
    ...overrides,
  };
}

const input = (body: unknown = BODY) => ({ method: 'POST', authorizationHeader: 'Bearer token', body });

describe('handleCreateSession', () => {
  it('opens a Stripe page for an unpaid order of the caller', async () => {
    const deps = makeDeps([ORDER]);
    const result = await handleCreateSession(input(), deps);
    expect(result).toEqual({ status: 200, body: { ok: true, url: 'https://checkout.stripe.com/c/pay/cs_test_1', sessionId: 'cs_test_1' } });

    const params = (deps.createSession as ReturnType<typeof vi.fn>).mock.calls[0][0] as URLSearchParams;
    expect(params.get('line_items[0][price_data][unit_amount]')).toBe('42500');
    expect(params.get('line_items[0][price_data][currency]')).toBe('jod');
    expect(params.get('metadata[targets]')).toBe('order:o1');
    expect(params.get('metadata[userId]')).toBe('user-row-1');
    expect(params.get('success_url')).toBe('https://shop.web.app/shop/confirmation?session_id={CHECKOUT_SESSION_ID}');
    expect(params.get('cancel_url')).toBe('https://shop.web.app/shop/payment');
  });

  it('charges several items, one line each, using the database amounts', async () => {
    const deps = makeDeps([ORDER, RENTAL]);
    const body = { ...BODY, targets: [{ type: 'order', id: 'o1' }, { type: 'rental', id: 'r1' }] };
    const result = await handleCreateSession(input(body), deps);
    expect(result.status).toBe(200);
    const params = (deps.createSession as ReturnType<typeof vi.fn>).mock.calls[0][0] as URLSearchParams;
    expect(params.get('line_items[1][price_data][unit_amount]')).toBe('20000');
    expect(params.get('metadata[targets]')).toBe('order:o1,rental:r1');
  });

  it('ignores any amount sent by the browser', async () => {
    const deps = makeDeps([ORDER]);
    await handleCreateSession(input({ ...BODY, amount: 1, total: 1, unit_amount: 1 }), deps);
    const params = (deps.createSession as ReturnType<typeof vi.fn>).mock.calls[0][0] as URLSearchParams;
    expect(params.get('line_items[0][price_data][unit_amount]')).toBe('42500');
  });

  it('ignores a currency, an owner or a user id sent by the browser', async () => {
    const deps = makeDeps([ORDER]);
    const body = { ...BODY, currency: 'USD', userId: 'someone-else', currency_code: 'EUR', totals: { total: 1, currency: 'USD' } };
    const result = await handleCreateSession(input(body), deps);
    expect(result.status).toBe(200);
    const params = (deps.createSession as ReturnType<typeof vi.fn>).mock.calls[0][0] as URLSearchParams;
    expect(params.get('line_items[0][price_data][currency]')).toBe('jod');
    expect(params.get('metadata[userId]')).toBe('user-row-1');
    expect(params.get('client_reference_id')).toBe('user-row-1');
  });

  it('answers 405, 401 and 400 for a bad call', async () => {
    const deps = makeDeps([ORDER]);
    expect((await handleCreateSession({ ...input(), method: 'GET' }, deps)).status).toBe(405);
    expect((await handleCreateSession({ ...input(), authorizationHeader: undefined }, deps)).status).toBe(401);
    expect((await handleCreateSession(input({ targets: [] }), deps)).status).toBe(400);
    expect(deps.createSession).not.toHaveBeenCalled();
  });

  it('answers 401 when the token is not valid', async () => {
    const deps = makeDeps([ORDER], { verifyCaller: vi.fn().mockRejectedValue(new Error('bad token')) });
    expect((await handleCreateSession(input(), deps)).status).toBe(401);
  });

  it('answers 403 when the login has no profile', async () => {
    const deps = makeDeps([ORDER], { findUserId: vi.fn().mockResolvedValue(null) });
    expect((await handleCreateSession(input(), deps)).status).toBe(403);
  });

  it('gives the same 404 for a missing item and for an item of somebody else', async () => {
    const someoneElses = { ...ORDER, userId: 'other-user' };
    expect((await handleCreateSession(input(), makeDeps([someoneElses]))).status).toBe(404);
    expect((await handleCreateSession(input(), makeDeps([]))).status).toBe(404);
  });

  it('answers 409 for something already paid', async () => {
    const deps = makeDeps([{ ...ORDER, isPayable: false }]);
    expect((await handleCreateSession(input(), deps)).status).toBe(409);
    expect(deps.createSession).not.toHaveBeenCalled();
  });

  it('refuses mixed currencies and unknown currencies', async () => {
    const body = { ...BODY, targets: [{ type: 'order', id: 'o1' }, { type: 'rental', id: 'r1' }] };
    expect((await handleCreateSession(input(body), makeDeps([ORDER, { ...RENTAL, currency: 'USD' }]))).status).toBe(400);
    expect((await handleCreateSession(input(), makeDeps([{ ...ORDER, currency: 'XYZ' }]))).status).toBe(400);
  });

  it('refuses an item with nothing to pay', async () => {
    expect((await handleCreateSession(input(), makeDeps([{ ...ORDER, amount: 0 }]))).status).toBe(400);
  });

  it('limits how often one user can open a page', async () => {
    const deps = makeDeps([ORDER], { rateLimiter: new RateLimiter(1) });
    expect((await handleCreateSession(input(), deps)).status).toBe(200);
    expect((await handleCreateSession(input(), deps)).status).toBe(429);
  });

  it('answers 502 without the reason when Stripe fails', async () => {
    const deps = makeDeps([ORDER], { createSession: vi.fn().mockRejectedValue(new Error('Stripe said: card_secret_detail')) });
    const result = await handleCreateSession(input(), deps);
    expect(result.status).toBe(502);
    expect(JSON.stringify(result.body)).not.toContain('card_secret_detail');
  });
});

describe('buildSessionParams', () => {
  it('adds the session placeholder after an existing query', () => {
    const params = buildSessionParams({ items: [ORDER], currency: 'JOD', userId: 'u', appBaseUrl: 'https://a.b', successPath: '/ok?order=o1', cancelPath: '/no' });
    expect(params?.get('success_url')).toBe('https://a.b/ok?order=o1&session_id={CHECKOUT_SESSION_ID}');
  });
});
