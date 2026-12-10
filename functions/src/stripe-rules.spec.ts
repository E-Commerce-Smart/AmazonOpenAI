import { describe, expect, it } from 'vitest';
import {
  decodeTargets,
  encodeTargets,
  isSafeReturnPath,
  isTestSecretKey,
  isValidBaseUrl,
  isWebhookSecret,
  parseCheckoutRequest,
  toStripeCharge,
} from './stripe-rules';

describe('toStripeCharge', () => {
  it('keeps the other currencies and uses cents', () => {
    expect(toStripeCharge(12.5, 'USD')).toEqual({ currency: 'USD', amount: 1250 });
    expect(toStripeCharge(0.1 + 0.2, 'EUR')).toEqual({ currency: 'EUR', amount: 30 });
  });

  it('charges the dinar in dollars at the fixed rate (1 USD = 0.709 JOD)', () => {
    expect(toStripeCharge(42.5, 'JOD')).toEqual({ currency: 'USD', amount: 5994 });
    expect(toStripeCharge(20, 'JOD')).toEqual({ currency: 'USD', amount: 2821 });
    expect(toStripeCharge(0.709, 'JOD')).toEqual({ currency: 'USD', amount: 100 });
  });

  it('refuses a price that cannot be charged', () => {
    expect(toStripeCharge(0, 'JOD')).toBeNull();
    expect(toStripeCharge(-5, 'USD')).toBeNull();
    expect(toStripeCharge(Number.NaN, 'USD')).toBeNull();
    expect(toStripeCharge(0.0001, 'JOD')).toBeNull();
  });
});

describe('keys', () => {
  it('accepts test keys only', () => {
    expect(isTestSecretKey('sk_test_abc')).toBe(true);
    expect(isTestSecretKey('sk_live_abc')).toBe(false);
    expect(isTestSecretKey('sk_test_')).toBe(false);
    expect(isTestSecretKey('')).toBe(false);
  });

  it('knows a webhook secret', () => {
    expect(isWebhookSecret('whsec_abc')).toBe(true);
    expect(isWebhookSecret('abc')).toBe(false);
  });

  it('accepts https sites and localhost only', () => {
    expect(isValidBaseUrl('https://shop.web.app')).toBe(true);
    expect(isValidBaseUrl('http://localhost:4200')).toBe(true);
    expect(isValidBaseUrl('http://shop.example.com')).toBe(false);
    expect(isValidBaseUrl('https://shop.example.com/path')).toBe(false);
    expect(isValidBaseUrl('https://evil.com@shop.com')).toBe(false);
  });
});

describe('isSafeReturnPath', () => {
  it('accepts a path inside our site', () => {
    expect(isSafeReturnPath('/shop/confirmation')).toBe(true);
    expect(isSafeReturnPath('/shop/payment?order=a,b')).toBe(true);
  });

  it('refuses addresses that could leave the site', () => {
    for (const bad of ['//evil.com', 'https://evil.com', '/\\evil.com', '/a/../b', 'shop', '', undefined, 42]) {
      expect(isSafeReturnPath(bad)).toBe(false);
    }
  });
});

describe('parseCheckoutRequest', () => {
  const good = { targets: [{ type: 'order', id: 'o1' }], successPath: '/ok', cancelPath: '/no' };

  it('accepts a good request and drops repeated targets', () => {
    const { request } = parseCheckoutRequest({ ...good, targets: [...good.targets, ...good.targets, { type: 'rental', id: 'r1' }] });
    expect(request?.targets).toEqual([{ type: 'order', id: 'o1' }, { type: 'rental', id: 'r1' }]);
  });

  it('refuses a bad body', () => {
    expect(parseCheckoutRequest(null).error).toBeDefined();
    expect(parseCheckoutRequest({ ...good, targets: [] }).error).toBeDefined();
    expect(parseCheckoutRequest({ ...good, targets: [{ type: 'booking', id: 'b1' }] }).error).toBeDefined();
    expect(parseCheckoutRequest({ ...good, targets: [{ type: 'order', id: '../x' }] }).error).toBeDefined();
    expect(parseCheckoutRequest({ ...good, successPath: '//evil.com' }).error).toBeDefined();
    const tooMany = Array.from({ length: 11 }, (_, index) => ({ type: 'order', id: `o${index}` }));
    expect(parseCheckoutRequest({ ...good, targets: tooMany }).error).toBeDefined();
  });
});

describe('encodeTargets / decodeTargets', () => {
  it('goes there and back', () => {
    const targets = [{ type: 'order' as const, id: 'o1' }, { type: 'rental' as const, id: 'r-2' }];
    expect(decodeTargets(encodeTargets(targets))).toEqual(targets);
  });

  it('refuses nonsense', () => {
    expect(decodeTargets('')).toBeNull();
    expect(decodeTargets('booking:b1')).toBeNull();
    expect(decodeTargets(undefined)).toBeNull();
  });
});
