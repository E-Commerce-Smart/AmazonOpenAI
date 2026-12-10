import { describe, expect, it, vi } from 'vitest';
import { StripeApiError, createStripeCheckoutSession } from './stripe-api';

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
