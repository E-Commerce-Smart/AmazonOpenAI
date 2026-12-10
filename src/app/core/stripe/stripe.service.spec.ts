import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebaseService } from '@core/firebase';
import { STRIPE_SETTINGS, StripeService } from './stripe.service';

const INPUT = { targets: [{ type: 'order' as const, id: 'o1' }], successPath: '/shop/confirmation', cancelPath: '/shop/payment' };
const FUNCTION_URL = 'https://f.test/createCheckoutSession';
const STRIPE_PAGE = 'https://checkout.stripe.com/c/pay/cs_test_1';

describe('StripeService', () => {
  let currentUser: { getIdToken: () => Promise<string> } | null;
  let assign: ReturnType<typeof vi.fn>;

  function setup(checkoutApiUrl: string, hostname?: string): StripeService {
    TestBed.configureTestingModule({
      providers: [
        { provide: FirebaseService, useValue: { auth: { get currentUser() { return currentUser; } } } },
        { provide: STRIPE_SETTINGS, useValue: { checkoutApiUrl, publishableKey: '' } },
        { provide: DOCUMENT, useValue: { location: { assign, hostname } } },
      ],
    });
    return TestBed.inject(StripeService);
  }

  const answerWith = (ok: boolean, body: unknown) => vi.fn().mockResolvedValue({ ok, json: async () => body });

  beforeEach(() => {
    currentUser = { getIdToken: async () => 'token-123' };
    assign = vi.fn();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('is off, and does nothing, while the function address is not set', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const service = setup('');
    expect(service.isEnabled()).toBe(false);
    expect((await service.startCheckout(INPUT)).ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('posts the targets with the login token and goes to the Stripe page', async () => {
    const fetchSpy = answerWith(true, { ok: true, url: STRIPE_PAGE, sessionId: 'cs_test_1' });
    vi.stubGlobal('fetch', fetchSpy);
    const result = await setup(FUNCTION_URL).startCheckout(INPUT);

    expect(result).toEqual({ ok: true });
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe(FUNCTION_URL);
    expect(options.headers.Authorization).toBe('Bearer token-123');
    expect(JSON.parse(options.body)).toEqual(INPUT);
    expect(assign).toHaveBeenCalledWith(STRIPE_PAGE);
  });

  it('never sends an amount (the server reads it from the database)', async () => {
    const fetchSpy = answerWith(true, { url: STRIPE_PAGE });
    vi.stubGlobal('fetch', fetchSpy);
    await setup(FUNCTION_URL).startCheckout(INPUT);
    expect(fetchSpy.mock.calls[0][1].body).not.toMatch(/amount|total|price/i);
  });

  it('asks for a login first', async () => {
    currentUser = null;
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const result = await setup(FUNCTION_URL).startCheckout(INPUT);
    expect(result).toEqual({ ok: false, error: 'Login required.' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('shows the text of the server and stays on the page', async () => {
    vi.stubGlobal('fetch', answerWith(false, { ok: false, error: 'This was already paid or cannot be paid now.' }));
    const result = await setup(FUNCTION_URL).startCheckout(INPUT);
    expect(result).toEqual({ ok: false, error: 'This was already paid or cannot be paid now.' });
    expect(assign).not.toHaveBeenCalled();
  });

  it('does not follow an address that is not Stripe', async () => {
    vi.stubGlobal('fetch', answerWith(true, { ok: true, url: 'https://evil.com/pay' }));
    const result = await setup(FUNCTION_URL).startCheckout(INPUT);
    expect(result.ok).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it('survives a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const result = await setup(FUNCTION_URL).startCheckout(INPUT);
    expect(result).toEqual({ ok: false, error: 'The payment service is not reachable.' });
  });

  describe('local test server', () => {
    it('turns on when the website runs on this computer and the test server answers', async () => {
      const fetchSpy = vi.fn().mockResolvedValue({ ok: true });
      vi.stubGlobal('fetch', fetchSpy);
      const service = setup('https://REPLACE_ME/createCheckoutSession', 'localhost');
      await vi.waitFor(() => expect(service.isEnabled()).toBe(true));
      expect(fetchSpy.mock.calls[0][0]).toBe('http://127.0.0.1:4242/health');
    });

    it('stays off when the test server is not running', async () => {
      const fetchSpy = vi.fn().mockRejectedValue(new Error('refused'));
      vi.stubGlobal('fetch', fetchSpy);
      const service = setup('', 'localhost');
      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled());
      expect(service.isEnabled()).toBe(false);
    });

    it('is never looked for on a deployed website', () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      expect(setup('', 'shop.web.app').isEnabled()).toBe(false);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('is not looked for when a real function address is set', () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      expect(setup(FUNCTION_URL, 'localhost').isEnabled()).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });
});
