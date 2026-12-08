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

/** MockAPI (HttpClient) errors with status 0 mean the request never reached the server. */
function isNetworkStatus(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && error.status === 0;
}

export function toAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;
  const firebaseCode = readCode(error);
  if (firebaseCode && FIREBASE_CODES[firebaseCode]) return new AuthError(FIREBASE_CODES[firebaseCode]);
  if (isNetworkStatus(error)) return new AuthError('network');
  return new AuthError('unknown');
}
