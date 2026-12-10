import { describe, expect, it, vi } from 'vitest';
import { handleLocalRequest, lookupUid, readLocalConfig, RealtimeRest, settleDependencies, watchUntilPaid, type LocalConfig } from './stripe-local-server';

const CONFIG: LocalConfig = {
  stripeSecretKey: 'sk_test_abc',
  firebaseApiKey: 'web-key',
  databaseUrl: 'https://example-default-rtdb.firebasedatabase.app',
  appBaseUrl: 'http://localhost:4200',
};

const ORDER_ROW = { userId: 'user-row-1', orderNo: 'ORD-1', status: 'pending', totals: { total: 42.5, currency: 'JOD' } };
const BODY = { targets: [{ type: 'order', id: 'o1' }], successPath: '/shop/confirmation', cancelPath: '/shop/payment' };
const json = (value: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => value });

/** A fake internet: answers by address, and remembers every call. */
function fakeFetch(answers: Array<[RegExp, (url: string, options?: RequestInit) => unknown]>) {
  return vi.fn(async (url: string, options?: RequestInit) => {
    for (const [pattern, answer] of answers) if (pattern.test(url)) return answer(url, options);
    throw new Error(`unexpected call ${url}`);
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

const loginOk = [/accounts:lookup/, () => json({ users: [{ localId: 'firebase-uid-1' }] })] as [RegExp, () => unknown];
const userRow = [/data\/users\.json/, () => json({ 'user-row-1': { uid: 'firebase-uid-1' } })] as [RegExp, () => unknown];
const orderRow = [/data\/orders\/o1\.json/, () => json(ORDER_ROW)] as [RegExp, () => unknown];
const stripeCreate = [/checkout\/sessions$/, () => json({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' })] as [RegExp, () => unknown];

const request = (overrides: Record<string, unknown> = {}) => ({ method: 'POST', path: '/createCheckoutSession', origin: 'http://localhost:4200', authorization: 'Bearer id-token', body: BODY, ...overrides });

describe('handleLocalRequest', () => {
  it('opens a Stripe page for the caller order and starts watching it', async () => {
    const fetchFunction = fakeFetch([loginOk, userRow, orderRow, stripeCreate]);
    const startWatching = vi.fn();
    const result = await handleLocalRequest(request(), { config: CONFIG, fetchFunction, startWatching });

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ ok: true, url: 'https://checkout.stripe.com/c/pay/cs_test_1', sessionId: 'cs_test_1' });
    expect(startWatching).toHaveBeenCalledWith('cs_test_1', expect.any(Object));
    expect(result.headers['Access-Control-Allow-Origin']).toBe('http://localhost:4200');
    // the amount comes from the database (42.5 JOD = 5994 USD cents), never from the browser
    const stripeCall = fetchFunction.mock.calls.find(([url]: [string]) => /checkout\/sessions$/.test(url));
    expect(String(stripeCall?.[1]?.body)).toContain('unit_amount%5D=5994');
  });

  it('answers the health check and the browser pre-flight', async () => {
    const fetchFunction = fakeFetch([]);
    expect((await handleLocalRequest(request({ method: 'GET', path: '/health' }), { config: CONFIG, fetchFunction })).body).toEqual({ ok: true, mode: 'stripe-local-test' });
    const preflight = await handleLocalRequest(request({ method: 'OPTIONS' }), { config: CONFIG, fetchFunction });
    expect(preflight.status).toBe(204);
    expect(preflight.headers['Access-Control-Allow-Headers']).toContain('Authorization');
  });

  it('does not allow a website from another address', async () => {
    const fetchFunction = fakeFetch([]);
    const result = await handleLocalRequest(request({ origin: 'https://evil.example' }), { config: CONFIG, fetchFunction });
    expect(result.status).toBe(403);
    expect(result.headers['Access-Control-Allow-Origin']).toBeUndefined();
    expect(fetchFunction).not.toHaveBeenCalled();
  });

  it('refuses an unknown address and a missing login', async () => {
    const fetchFunction = fakeFetch([]);
    expect((await handleLocalRequest(request({ path: '/other' }), { config: CONFIG, fetchFunction })).status).toBe(404);
    const noLogin = await handleLocalRequest(request({ authorization: undefined }), { config: CONFIG, fetchFunction });
    expect(noLogin.status).toBeGreaterThanOrEqual(400);
    expect(noLogin.status).toBeLessThan(500);
  });

  it('refuses a login that Firebase does not accept, and never calls Stripe', async () => {
    const fetchFunction = fakeFetch([[/accounts:lookup/, () => json({}, 400)], stripeCreate]);
    const startWatching = vi.fn();
    const result = await handleLocalRequest(request(), { config: CONFIG, fetchFunction, startWatching });
    expect(result.status).toBeGreaterThanOrEqual(400);
    expect(startWatching).not.toHaveBeenCalled();
    expect(fetchFunction.mock.calls.some(([url]: [string]) => /stripe\.com/.test(url))).toBe(false);
  });

  it('refuses an order that belongs to someone else', async () => {
    const otherOrder = [/data\/orders\/o1\.json/, () => json({ ...ORDER_ROW, userId: 'someone-else' })] as [RegExp, () => unknown];
    const fetchFunction = fakeFetch([loginOk, userRow, otherOrder, stripeCreate]);
    const result = await handleLocalRequest(request(), { config: CONFIG, fetchFunction, startWatching: vi.fn() });
    expect(result.status).toBeGreaterThanOrEqual(400);
    expect(fetchFunction.mock.calls.some(([url]: [string]) => /stripe\.com/.test(url))).toBe(false);
  });
});

describe('finding the customer when the database has no uid index', () => {
  it('still opens the page by searching all users', async () => {
    const noIndex = [/data\/users\.json/, (url: string) => (url.includes('orderBy') ? json({ error: 'Index not defined' }, 400) : json({ 'user-row-1': { uid: 'firebase-uid-1' }, other: { uid: 'x' } }))] as [RegExp, (url: string) => unknown];
    const fetchFunction = fakeFetch([loginOk, noIndex, orderRow, stripeCreate]);
    const result = await handleLocalRequest(request(), { config: CONFIG, fetchFunction, startWatching: vi.fn() });
    expect(result.status).toBe(200);
  });
});

describe('lookupUid', () => {
  it('returns the uid of a valid token', async () => {
    expect(await lookupUid('k', 't', fakeFetch([loginOk]))).toBe('firebase-uid-1');
  });
  it('rejects a disabled account, an empty answer and a failed call', async () => {
    await expect(lookupUid('k', 't', fakeFetch([[/lookup/, () => json({ users: [{ localId: 'a', disabled: true }] })]]))).rejects.toThrow();
    await expect(lookupUid('k', 't', fakeFetch([[/lookup/, () => json({})]]))).rejects.toThrow();
    await expect(lookupUid('k', 't', fakeFetch([[/lookup/, () => json({}, 400)]]))).rejects.toThrow();
  });
});

describe('RealtimeRest and settleDependencies', () => {
  it('saves the payment only once (a second try is told "already there")', async () => {
    const statuses = [200, 412];
    const fetchFunction = fakeFetch([[/payments/, () => json({}, statuses.shift() ?? 200)]]);
    const database = new RealtimeRest(CONFIG.databaseUrl, 'tok', fetchFunction);
    expect(await database.putIfAbsent('data/payments/p1', { id: 'p1' })).toBe(true);
    expect(await database.putIfAbsent('data/payments/p1', { id: 'p1' })).toBe(false);
    const options = fetchFunction.mock.calls[0][1] as RequestInit;
    expect((options.headers as Record<string, string>)['if-match']).toBe('null_etag');
  });

  it('marks an order confirmed through the customer login', async () => {
    const patch = vi.fn(() => json({}));
    const fetchFunction = fakeFetch([[/orders\/o1\.json/, (_url, options) => (options?.method === 'PATCH' ? patch() : json(ORDER_ROW))]]);
    const deps = settleDependencies(new RealtimeRest(CONFIG.databaseUrl, 'tok', fetchFunction));
    const item = await deps.readItem('order', 'o1');
    expect(item).toMatchObject({ id: 'o1', amount: 42.5, isPayable: true });
    await deps.markPaid(item!, 'cs_test_1', 'user-row-1', '2026-12-10T10:00:00.000Z');
    expect(patch).toHaveBeenCalledTimes(1);
    expect(fetchFunction.mock.calls.every(([url]: [string]) => url.includes('auth=tok'))).toBe(true);
  });
});

describe('watchUntilPaid', () => {
  const sessionAnswer = (status: string, livemode = false) => ({ id: 'cs_test_1', payment_status: status, amount_total: 5994, currency: 'usd', livemode, metadata: { userId: 'user-row-1', targets: 'order:o1' } });
  const deps = () => ({
    readItem: vi.fn().mockResolvedValue({ type: 'order', id: 'o1', userId: 'user-row-1', label: 'Order ORD-1', amount: 42.5, currency: 'JOD', isPayable: true, paymentId: '' }),
    savePaymentOnce: vi.fn().mockResolvedValue(true),
    markPaid: vi.fn().mockResolvedValue(undefined),
  });
  const options = (answers: unknown[], dependencies = deps()) => {
    const remaining = [...answers];
    return {
      stripeSecretKey: 'sk_test_abc',
      sessionId: 'cs_test_1',
      deps: dependencies,
      fetchFunction: fakeFetch([[/checkout\/sessions\/cs_test_1/, () => json(remaining.shift() ?? sessionAnswer('unpaid'))]]),
      sleep: async () => undefined,
      everyMs: 1,
      forMs: 5,
      log: () => undefined,
    };
  };

  it('waits while unpaid, then records the payment once Stripe says paid', async () => {
    const dependencies = deps();
    expect(await watchUntilPaid(options([sessionAnswer('unpaid'), sessionAnswer('unpaid'), sessionAnswer('paid')], dependencies))).toBe('paid');
    expect(dependencies.savePaymentOnce).toHaveBeenCalledTimes(1);
    expect(dependencies.markPaid).toHaveBeenCalledTimes(1);
  });

  it('gives up after the time and writes nothing', async () => {
    const dependencies = deps();
    expect(await watchUntilPaid(options([], dependencies))).toBe('timed-out');
    expect(dependencies.savePaymentOnce).not.toHaveBeenCalled();
  });

  it('refuses a live-mode page', async () => {
    const dependencies = deps();
    expect(await watchUntilPaid(options([sessionAnswer('paid', true)], dependencies))).toBe('live-mode-refused');
    expect(dependencies.savePaymentOnce).not.toHaveBeenCalled();
  });

  it('refuses to save when the paid amount is not the database amount', async () => {
    const dependencies = deps();
    expect(await watchUntilPaid(options([{ ...sessionAnswer('paid'), amount_total: 100 }], dependencies))).toBe('amount-mismatch');
    expect(dependencies.markPaid).not.toHaveBeenCalled();
  });
});

describe('readLocalConfig', () => {
  it('accepts a test key and uses the local default address', () => {
    const config = readLocalConfig({ STRIPE_SECRET_KEY: 'sk_test_abc', FIREBASE_API_KEY: 'k', FIREBASE_DATABASE_URL: 'https://x.firebasedatabase.app' });
    expect(config.appBaseUrl).toBe('http://localhost:4200');
  });
  it('refuses a live key, a missing key and a non-local address', () => {
    const base = { FIREBASE_API_KEY: 'k', FIREBASE_DATABASE_URL: 'https://x.firebasedatabase.app' };
    expect(() => readLocalConfig({ ...base, STRIPE_SECRET_KEY: 'sk_live_abc' })).toThrow(/TEST/);
    expect(() => readLocalConfig({ ...base })).toThrow(/TEST/);
    expect(() => readLocalConfig({ ...base, STRIPE_SECRET_KEY: 'sk_test_abc', APP_BASE_URL: 'https://shop.example' })).toThrow(/localhost/);
  });
});
