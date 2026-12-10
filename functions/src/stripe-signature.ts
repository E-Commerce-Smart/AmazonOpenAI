// OWNER: Eyad (eyad) — checks that a webhook call really comes from Stripe (no package needed: plain HMAC-SHA256).
import { createHmac, timingSafeEqual } from 'node:crypto';

/** A call older than this is refused (it could be a copy somebody saved and sends again). */
export const SIGNATURE_TOLERANCE_SECONDS = 300;

/** The text Stripe signs: the timestamp, a dot, and the exact body it sent. */
export function signStripePayload(rawBody: string, secret: string, timestampSeconds: number): string {
  return createHmac('sha256', secret).update(`${timestampSeconds}.${rawBody}`).digest('hex');
}

/** The header looks like  `t=1700000000,v1=abc...,v1=def...`  (Stripe may send several v1 values). */
function readHeader(header: string): { timestamp: number; signatures: string[] } | null {
  let timestamp = Number.NaN;
  const signatures: string[] = [];
  for (const part of header.split(',')) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex < 0) continue;
    const name = part.slice(0, separatorIndex).trim();
    const value = part.slice(separatorIndex + 1).trim();
    if (name === 't') timestamp = Number(value);
    if (name === 'v1') signatures.push(value);
  }
  if (!Number.isInteger(timestamp) || signatures.length === 0) return null;
  return { timestamp, signatures };
}

function sameText(first: string, second: string): boolean {
  const firstBytes = Buffer.from(first);
  const secondBytes = Buffer.from(second);
  // timingSafeEqual needs the same length; a different length is simply "not equal".
  return firstBytes.length === secondBytes.length && timingSafeEqual(firstBytes, secondBytes);
}

export function verifyStripeSignature(input: { rawBody: string; header: string | undefined; secret: string; nowSeconds: number }): boolean {
  const { rawBody, header, secret, nowSeconds } = input;
  if (!header || !secret) return false;
  const parsed = readHeader(header);
  if (!parsed) return false;
  if (Math.abs(nowSeconds - parsed.timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = signStripePayload(rawBody, secret, parsed.timestamp);
  return parsed.signatures.some((signature) => sameText(signature, expected));
}
