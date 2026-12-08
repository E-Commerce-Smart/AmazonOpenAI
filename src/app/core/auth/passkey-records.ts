// OWNER: Eyad (eyad) — plain functions that build what the fingerprint / Face ID flow needs.
// No Angular here, so they are easy to read and to test.
import type { PasskeyRecord } from '@core/firebase';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser';
import { AuthError } from './auth-error';

const SITE_NAME = 'Smart Event Platform';
const CHALLENGE_BYTES = 32;
const PROMPT_TIMEOUT_MS = 60_000;
/** The two signature types every device supports: ES256 (-7) and RS256 (-257). */
const SIGNATURE_TYPES = [-7, -257];
const MAX_DEVICE_NAME_LENGTH = 60; // same limit as database.rules.json

/** Turns bytes into the URL-safe text WebAuthn uses (base64url). */
export function toBase64Url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A new random one-time text. The device signs it, so an old answer can never be replayed. */
export function makeChallenge(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(CHALLENGE_BYTES)));
}

/** "My phone"-style label from the browser's user agent text. Only to help the person recognise the device. */
export function describeDevice(userAgent: string): string {
  const systems: [RegExp, string][] = [
    [/iPhone|iPad/i, 'iPhone / iPad'],
    [/Android/i, 'Android phone'],
    [/Windows/i, 'Windows computer'],
    [/Macintosh|Mac OS/i, 'Mac'],
    [/Linux/i, 'Linux computer'],
  ];
  const match = systems.find(([pattern]) => pattern.test(userAgent));
  return (match ? match[1] : 'This device').slice(0, MAX_DEVICE_NAME_LENGTH);
}

export interface RegistrationOptionsInput {
  relyingPartyId: string;
  uid: string;
  email: string;
  displayName: string;
  /** Passkeys this person already has, so the same device is not registered twice. */
  knownCredentialIds: string[];
}

export function buildRegistrationOptions(input: RegistrationOptionsInput): PublicKeyCredentialCreationOptionsJSON {
  return {
    rp: { id: input.relyingPartyId, name: SITE_NAME },
    user: { id: toBase64Url(new TextEncoder().encode(input.uid)), name: input.email, displayName: input.displayName },
    challenge: makeChallenge(),
    pubKeyCredParams: SIGNATURE_TYPES.map((alg) => ({ type: 'public-key', alg })),
    excludeCredentials: input.knownCredentialIds.map((id) => ({ id, type: 'public-key' })),
    // 'platform' = the sensor built into this device; 'required' = the device must check a finger or face, not only a PIN-less tap.
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
    attestation: 'none',
    timeout: PROMPT_TIMEOUT_MS,
  };
}

export function buildAuthenticationOptions(relyingPartyId: string, credentialIds: string[]): PublicKeyCredentialRequestOptionsJSON {
  return {
    rpId: relyingPartyId,
    challenge: makeChallenge(),
    allowCredentials: credentialIds.map((id) => ({ id, type: 'public-key' })),
    userVerification: 'required',
    timeout: PROMPT_TIMEOUT_MS,
  };
}

/** The record saved in Realtime Database at passkeys/<uid>/<credentialId> (shape and limits: database.rules.json). */
export function buildPasskeyRecord(response: RegistrationResponseJSON, deviceName: string, nowIso: string): PasskeyRecord {
  const publicKey = response.response.publicKey;
  if (!publicKey) throw new AuthError('passkey-failed'); // very old browsers do not hand over the public key
  return {
    credentialId: response.id,
    publicKey,
    counter: 0,
    transports: response.response.transports ?? [],
    deviceName,
    createdAt: nowIso,
    lastUsedAt: null,
  };
}
