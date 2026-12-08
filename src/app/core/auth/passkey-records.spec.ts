import { describe, expect, it } from 'vitest';
import type { RegistrationResponseJSON } from '@simplewebauthn/browser';
import {
  buildAuthenticationOptions,
  buildPasskeyRecord,
  buildRegistrationOptions,
  describeDevice,
  makeChallenge,
  toBase64Url,
} from './passkey-records';

function makeResponse(changes: Partial<RegistrationResponseJSON['response']> = {}): RegistrationResponseJSON {
  return {
    id: 'credential-1',
    rawId: 'credential-1',
    type: 'public-key',
    clientExtensionResults: {},
    response: { clientDataJSON: 'x', attestationObject: 'y', publicKey: 'public-key-text', transports: ['internal'], ...changes },
  };
}

describe('toBase64Url', () => {
  it('uses only URL-safe characters and no padding', () => {
    const text = toBase64Url(new Uint8Array([251, 255, 254, 1, 2]));

    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(text).toBe('-__-AQI');
  });
});

describe('makeChallenge', () => {
  it('gives a different text every time', () => {
    expect(makeChallenge()).not.toBe(makeChallenge());
  });
});

describe('describeDevice', () => {
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone / iPad'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8)', 'Android phone'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Windows computer'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'Mac'],
    ['something unknown', 'This device'],
  ])('names %s as %s', (userAgent, expected) => {
    expect(describeDevice(userAgent)).toBe(expected);
  });
});

describe('buildRegistrationOptions', () => {
  const input = { relyingPartyId: 'localhost', uid: 'uid-1', email: 'lina@example.com', displayName: 'Lina', knownCredentialIds: ['old-1'] };

  it('asks for the sensor built into the device and requires a finger or face check', () => {
    const options = buildRegistrationOptions(input);

    expect(options.rp.id).toBe('localhost');
    expect(options.authenticatorSelection).toMatchObject({ authenticatorAttachment: 'platform', userVerification: 'required' });
    expect(options.user.name).toBe('lina@example.com');
    expect(options.pubKeyCredParams.map((type) => type.alg)).toEqual([-7, -257]);
  });

  it('excludes the passkeys the person already has', () => {
    expect(buildRegistrationOptions(input).excludeCredentials).toEqual([{ id: 'old-1', type: 'public-key' }]);
  });
});

describe('buildAuthenticationOptions', () => {
  it('only allows the passkey of this browser', () => {
    const options = buildAuthenticationOptions('localhost', ['credential-1']);

    expect(options.rpId).toBe('localhost');
    expect(options.allowCredentials).toEqual([{ id: 'credential-1', type: 'public-key' }]);
    expect(options.userVerification).toBe('required');
  });
});

describe('buildPasskeyRecord', () => {
  it('builds the record that database.rules.json accepts', () => {
    const record = buildPasskeyRecord(makeResponse(), 'Mac', '2026-12-08T10:00:00.000Z');

    expect(record).toEqual({
      credentialId: 'credential-1',
      publicKey: 'public-key-text',
      counter: 0,
      transports: ['internal'],
      deviceName: 'Mac',
      createdAt: '2026-12-08T10:00:00.000Z',
      lastUsedAt: null,
    });
  });

  it('uses an empty list when the device gives no transports', () => {
    expect(buildPasskeyRecord(makeResponse({ transports: undefined }), 'Mac', 'now').transports).toEqual([]);
  });

  it('refuses a response without a public key', () => {
    expect(() => buildPasskeyRecord(makeResponse({ publicKey: undefined }), 'Mac', 'now')).toThrowError('could not verify');
  });
});
