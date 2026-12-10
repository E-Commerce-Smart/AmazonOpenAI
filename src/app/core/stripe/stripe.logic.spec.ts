import { describe, expect, it } from 'vitest';
import { isCheckoutApiUnset, isLocalHostName, isStripeCheckoutUrl, isStripeEnabled, readCheckoutAnswer, readSessionId, readStripeSettings } from './stripe.logic';

describe('readStripeSettings', () => {
  it('gives empty values while the environment has none', () => {
    expect(readStripeSettings({ emailApiUrl: 'x' })).toEqual({ checkoutApiUrl: '', publishableKey: '' });
  });

  it('reads the values when they exist', () => {
    const settings = readStripeSettings({ stripeCheckoutApiUrl: 'https://f.test/createCheckoutSession', stripePublishableKey: 'pk_test_1' });
    expect(settings).toEqual({ checkoutApiUrl: 'https://f.test/createCheckoutSession', publishableKey: 'pk_test_1' });
  });
});

describe('isStripeEnabled', () => {
  const url = 'https://f.test/createCheckoutSession';

  it('is off without a real function address', () => {
    expect(isStripeEnabled({ checkoutApiUrl: '', publishableKey: '' })).toBe(false);
    expect(isStripeEnabled({ checkoutApiUrl: 'https://REPLACE_ME/x', publishableKey: '' })).toBe(false);
    expect(isStripeEnabled({ checkoutApiUrl: 'http://example.com/x', publishableKey: '' })).toBe(false);
  });

  it('is on for https and for the local emulator', () => {
    expect(isStripeEnabled({ checkoutApiUrl: url, publishableKey: '' })).toBe(true);
    expect(isStripeEnabled({ checkoutApiUrl: 'http://localhost:5001/x', publishableKey: 'pk_test_1' })).toBe(true);
  });

  it('is off when the publishable key is a live key', () => {
    expect(isStripeEnabled({ checkoutApiUrl: url, publishableKey: 'pk_live_1' })).toBe(false);
  });
});

describe('isStripeCheckoutUrl', () => {
  it('accepts only the https Stripe Checkout host', () => {
    expect(isStripeCheckoutUrl('https://checkout.stripe.com/c/pay/cs_test_1')).toBe(true);
    expect(isStripeCheckoutUrl('http://checkout.stripe.com/c/pay/cs_test_1')).toBe(false);
    expect(isStripeCheckoutUrl('https://checkout.stripe.com.evil.com/x')).toBe(false);
    expect(isStripeCheckoutUrl('https://evil.com/checkout.stripe.com')).toBe(false);
    expect(isStripeCheckoutUrl('javascript:alert(1)')).toBe(false);
    expect(isStripeCheckoutUrl('not a url')).toBe(false);
  });
});

describe('readCheckoutAnswer', () => {
  it('gives the page address', () => {
    expect(readCheckoutAnswer({ ok: true, url: 'https://checkout.stripe.com/c/pay/cs_test_1' }).url).toBe('https://checkout.stripe.com/c/pay/cs_test_1');
  });

  it('refuses an address that is not Stripe, with a customer text', () => {
    const answer = readCheckoutAnswer({ ok: true, url: 'https://evil.com/pay' });
    expect(answer.url).toBeUndefined();
    expect(answer.error).toBeTruthy();
  });

  it('passes the text of the server, or a default one', () => {
    expect(readCheckoutAnswer({ ok: false, error: 'This was already paid.' }).error).toBe('This was already paid.');
    expect(readCheckoutAnswer(null).error).toBeTruthy();
  });
});

describe('readSessionId', () => {
  it('reads the id Stripe adds to the return address', () => {
    expect(readSessionId('?session_id=cs_test_a1B2')).toBe('cs_test_a1B2');
  });

  it('gives an empty text for a missing or strange value', () => {
    expect(readSessionId('')).toBe('');
    expect(readSessionId('?session_id=<script>')).toBe('');
  });
});

describe('local test server helpers', () => {
  it('knows a page opened from this computer', () => {
    expect(isLocalHostName('localhost')).toBe(true);
    expect(isLocalHostName('127.0.0.1')).toBe(true);
    expect(isLocalHostName('shop.web.app')).toBe(false);
    expect(isLocalHostName(undefined)).toBe(false);
  });

  it('knows when the function address is not set', () => {
    expect(isCheckoutApiUnset({ checkoutApiUrl: '', publishableKey: '' })).toBe(true);
    expect(isCheckoutApiUnset({ checkoutApiUrl: 'https://REPLACE_ME/x', publishableKey: '' })).toBe(true);
    expect(isCheckoutApiUnset({ checkoutApiUrl: 'https://f.test/x', publishableKey: '' })).toBe(false);
  });
});
