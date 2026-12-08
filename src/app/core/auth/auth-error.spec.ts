import { describe, expect, it } from 'vitest';
import { AuthError, toAuthError } from './auth-error';

describe('toAuthError', () => {
  it('gives the same generic message for every "wrong login" Firebase code', () => {
    const codes = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'];
    const messages = codes.map((code) => toAuthError({ code }).message);

    expect(new Set(messages).size).toBe(1);
    expect(messages[0]).toBe('Wrong email or password.');
  });

  it.each([
    ['auth/email-already-in-use', 'email-in-use'],
    ['auth/weak-password', 'weak-password'],
    ['auth/too-many-requests', 'too-many-attempts'],
    ['auth/network-request-failed', 'network'],
    ['auth/popup-closed-by-user', 'cancelled'],
    ['auth/user-disabled', 'suspended'],
  ])('maps %s to %s', (firebaseCode, expectedCode) => {
    expect(toAuthError({ code: firebaseCode }).code).toBe(expectedCode);
  });

  it('treats an HTTP status 0 (server not reached) as a network problem', () => {
    expect(toAuthError({ status: 0 }).code).toBe('network');
  });

  it('never shows a raw Firebase code to the user', () => {
    const error = toAuthError({ code: 'auth/something-new-and-strange' });

    expect(error.code).toBe('unknown');
    expect(error.message).not.toContain('auth/');
  });

  it('treats closing the fingerprint / Face ID prompt as "cancelled"', () => {
    expect(toAuthError(Object.assign(new Error('closed'), { name: 'NotAllowedError' })).code).toBe('cancelled');
  });

  it('turns a WebAuthn library error into a friendly passkey message', () => {
    const error = toAuthError({ code: 'ERROR_AUTHENTICATOR_GENERAL_ERROR' });

    expect(error.code).toBe('passkey-failed');
    expect(error.message).not.toContain('ERROR_');
  });

  it('keeps an AuthError as it is', () => {
    const original = new AuthError('pending-approval');

    expect(toAuthError(original)).toBe(original);
  });

  it('copes with values that are not errors at all', () => {
    expect(toAuthError(null).code).toBe('unknown');
    expect(toAuthError('boom').code).toBe('unknown');
  });
});
