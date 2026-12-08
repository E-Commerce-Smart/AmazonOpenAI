// OWNER: Eyad (eyad) — turns any login / sign-up failure into ONE friendly message.
// Pages never show raw Firebase codes (like "auth/invalid-credential") and never reveal whether an email exists.

export type AuthErrorCode =
  | 'wrong-credentials'
  | 'email-in-use'
  | 'weak-password'
  | 'too-many-attempts'
  | 'network'
  | 'pending-approval'
  | 'suspended'
  | 'rejected'
  | 'cancelled'
  | 'passkey-unavailable'
  | 'passkey-not-set-up'
  | 'passkey-failed'
  | 'face-unavailable'
  | 'face-camera-blocked'
  | 'face-not-set-up'
  | 'face-not-found'
  | 'face-many-people'
  | 'face-not-live'
  | 'face-too-many-tries'
  | 'face-failed'
  | 'unknown';

const MESSAGES: Record<AuthErrorCode, string> = {
  // One generic message on purpose: we never say if the email or the password was wrong.
  'wrong-credentials': 'Wrong email or password.',
  'email-in-use': 'This email is already registered. Try logging in instead.',
  'weak-password': 'Choose a stronger password (at least 8 characters with letters and numbers).',
  'too-many-attempts': 'Too many attempts. Please wait a few minutes and try again.',
  network: 'We could not reach the server. Check your internet connection and try again.',
  'pending-approval': 'An admin has to approve your company first. We will let you in as soon as it is approved.',
  suspended: 'This account is suspended. Please contact support.',
  rejected: 'This account was not approved. Please contact support.',
  cancelled: 'The sign-in was cancelled.',
  'passkey-unavailable': 'Fingerprint / Face ID is not available in this browser. Use your email and password instead.',
  'passkey-not-set-up': 'Fingerprint / Face ID is not set up on this device yet. Log in with your email and password, then enable it.',
  'passkey-failed': 'We could not verify your fingerprint or Face ID. Please try again.',
  'face-unavailable': 'Face unlock needs a camera, and this browser or device has none.',
  'face-camera-blocked': 'The camera is blocked. Allow camera access for this site in your browser, then try again.',
  'face-not-set-up': 'Face unlock is not set up on this device yet. Log in first, then enable it.',
  'face-not-found': 'We could not see a face. Look straight at the camera in good light and try again.',
  'face-many-people': 'We saw more than one face. Make sure only you are in front of the camera.',
  'face-not-live': 'We could not confirm that a live person is in front of the camera. Look straight at it, without a photo or a screen, and try again.',
  'face-too-many-tries': 'Your face did not match after 3 tries. Please log in with your password or passkey instead.',
  'face-failed': 'Face unlock could not start. Try again, or use your password or passkey.',
  unknown: 'Something went wrong. Please try again.',
};

/** Which friendly code belongs to which Firebase error code. */
const FIREBASE_CODES: Record<string, AuthErrorCode> = {
  'auth/invalid-credential': 'wrong-credentials',
  'auth/wrong-password': 'wrong-credentials',
  'auth/user-not-found': 'wrong-credentials',
  'auth/invalid-email': 'wrong-credentials',
  'auth/email-already-in-use': 'email-in-use',
  'auth/weak-password': 'weak-password',
  'auth/too-many-requests': 'too-many-attempts',
  'auth/network-request-failed': 'network',
  'auth/popup-closed-by-user': 'cancelled',
  'auth/cancelled-popup-request': 'cancelled',
  'auth/user-disabled': 'suspended',
};

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode) {
    super(MESSAGES[code]);
    this.name = 'AuthError';
  }
}

function readCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null;
  return typeof error.code === 'string' ? error.code : null;
}

/** Errors from the data layer with status 0 mean the request never reached the server. */
function readName(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('name' in error)) return null;
  return typeof error.name === 'string' ? error.name : null;
}

function isNetworkStatus(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && error.status === 0;
}

export function toAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;
  const firebaseCode = readCode(error);
  if (firebaseCode && FIREBASE_CODES[firebaseCode]) return new AuthError(FIREBASE_CODES[firebaseCode]);
  // The browser says NotAllowedError when the person closes the fingerprint / Face ID prompt.
  if (readName(error) === 'NotAllowedError' || readName(error) === 'AbortError') return new AuthError('cancelled');
  // The WebAuthn library gives its own errors codes that start with ERROR_.
  if (firebaseCode?.startsWith('ERROR_')) return new AuthError('passkey-failed');
  if (isNetworkStatus(error)) return new AuthError('network');
  return new AuthError('unknown');
}
