import { describe, expect, it, vi } from 'vitest';
import { StripeApiError, createStripeCheckoutSession, retrieveStripeCheckoutSession } from './stripe-api';

describe('createStripeCheckoutSession', () => {
  it('posts a form with the secret key and returns the page address', async () => {
    const fetchFake = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' }) });
    const params = new URLSearchParams({ mode: 'payment' });
    const session = await createStripeCheckoutSession('sk_test_abc', params, fetchFake as unknown as typeof fetch);

    expect(session).toEqual({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    const [url, options] = fetchFake.mock.calls[0];
    expect(url).toBe('https://api.stripe.com/v1/checkout/sessions');
    expect(options.headers.Authorization).toBe('Bearer sk_test_abc');
    expect(options.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    expect(options.body).toBe('mode=payment');
  });

  it('fails with the status when Stripe says no, without copying its answer', async () => {
    const fetchFake = vi.fn().mockResolvedValue({ ok: false, status: 400, json: async () => ({ error: { message: 'secret details' } }) });
    const error = await createStripeCheckoutSession('sk_test_abc', new URLSearchParams(), fetchFake as unknown as typeof fetch).catch((caught) => caught);
    expect(error).toBeInstanceOf(StripeApiError);
    expect(error.status).toBe(400);
    expect(error.message).not.toContain('secret details');
  });

  it('fails when the answer has no page address', async () => {
    const fetchFake = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'cs_test_1' }) });
    await expect(createStripeCheckoutSession('sk_test_abc', new URLSearchParams(), fetchFake as unknown as typeof fetch)).rejects.toBeInstanceOf(StripeApiError);
  });
});

describe('retrieveStripeCheckoutSession', () => {
  it('asks Stripe about one page and returns only the fields we need', async () => {
    const fetchFake = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'cs_test_1', payment_status: 'paid', amount_total: 5994, currency: 'usd', livemode: false, metadata: { userId: 'u1', targets: 'order:o1' }, customer_email: 'x@y.z' }),
    });
    const session = await retrieveStripeCheckoutSession('sk_test_abc', 'cs_test_1', fetchFake as unknown as typeof fetch);
    expect(session).toEqual({ id: 'cs_test_1', payment_status: 'paid', amount_total: 5994, currency: 'usd', livemode: false, metadata: { userId: 'u1', targets: 'order:o1' } });
    const [url, options] = fetchFake.mock.calls[0];
    expect(url).toBe('https://api.stripe.com/v1/checkout/sessions/cs_test_1');
    expect(options.headers.Authorization).toBe('Bearer sk_test_abc');
  });

  it('refuses a strange session id without calling Stripe', async () => {
    const fetchFake = vi.fn();
    await expect(retrieveStripeCheckoutSession('sk_test_abc', '../customers', fetchFake as unknown as typeof fetch)).rejects.toBeInstanceOf(StripeApiError);
    expect(fetchFake).not.toHaveBeenCalled();
  });

  it('fails with the status when Stripe says no', async () => {
    const fetchFake = vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) });
    const error = await retrieveStripeCheckoutSession('sk_test_abc', 'cs_test_1', fetchFake as unknown as typeof fetch).catch((caught) => caught);
    expect(error.status).toBe(404);
  });

  it('marks a live page as live', async () => {
    const fetchFake = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'cs_live_1', payment_status: 'paid', livemode: true }) });
    const session = await retrieveStripeCheckoutSession('sk_test_abc', 'cs_live_1', fetchFake as unknown as typeof fetch);
    expect(session.livemode).toBe(true);
  });
});
