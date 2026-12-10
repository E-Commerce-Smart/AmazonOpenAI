import { describe, expect, it } from 'vitest';
import { SIGNATURE_TOLERANCE_SECONDS, signStripePayload, verifyStripeSignature } from './stripe-signature';

const SECRET = 'whsec_test_secret';
const BODY = '{"type":"checkout.session.completed"}';
const NOW = 1_800_000_000;

function headerFor(body: string, timestamp: number, secret = SECRET): string {
  return `t=${timestamp},v1=${signStripePayload(body, secret, timestamp)}`;
}

describe('verifyStripeSignature', () => {
  it('accepts a genuine call', () => {
    expect(verifyStripeSignature({ rawBody: BODY, header: headerFor(BODY, NOW), secret: SECRET, nowSeconds: NOW })).toBe(true);
  });

  it('accepts when one of several v1 values matches', () => {
    const header = `t=${NOW},v1=${'0'.repeat(64)},v1=${signStripePayload(BODY, SECRET, NOW)}`;
    expect(verifyStripeSignature({ rawBody: BODY, header, secret: SECRET, nowSeconds: NOW })).toBe(true);
  });

  it('refuses a changed body', () => {
    expect(verifyStripeSignature({ rawBody: `${BODY} `, header: headerFor(BODY, NOW), secret: SECRET, nowSeconds: NOW })).toBe(false);
  });

  it('refuses a wrong secret', () => {
    expect(verifyStripeSignature({ rawBody: BODY, header: headerFor(BODY, NOW, 'whsec_other'), secret: SECRET, nowSeconds: NOW })).toBe(false);
  });

  it('refuses an old call', () => {
    const oldTime = NOW - SIGNATURE_TOLERANCE_SECONDS - 1;
    expect(verifyStripeSignature({ rawBody: BODY, header: headerFor(BODY, oldTime), secret: SECRET, nowSeconds: NOW })).toBe(false);
  });

  it('refuses a missing or broken header', () => {
    for (const header of [undefined, '', 'nonsense', `t=${NOW}`, `v1=abc`, `t=abc,v1=abc`]) {
      expect(verifyStripeSignature({ rawBody: BODY, header, secret: SECRET, nowSeconds: NOW })).toBe(false);
    }
  });
});
