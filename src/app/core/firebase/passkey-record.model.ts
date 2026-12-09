// OWNER: Wadea (wadea). The shape of the data we keep in Firebase Realtime Database for fingerprint / Face ID.
// These are NOT normal entities (no repository). The database keeps all other data (users, products, orders...).
//
// A "passkey" is how the browser talks to the fingerprint / Face ID sensor of the device (WebAuthn).
// The browser cannot tell us if it was a finger or a face, so we only store a label the user types (deviceName).

/** One registered fingerprint / Face ID credential of one user: passkeys/<uid>/<credentialId> */
export interface PasskeyRecord {
  /** The id the browser gave us for this credential (base64url text). It is also the key in the database. */
  credentialId: string;
  /** The public key (base64url text). Public keys are not secret. */
  publicKey: string;
  /** Grows on every use. If it ever goes down, the key was cloned. */
  counter: number;
  /** For example ['internal'] = the built-in sensor of the device. */
  transports: string[];
  /** A name the user can recognise, for example "My phone". */
  deviceName: string;
  /** ISO datetime. */
  createdAt: string;
  /** ISO datetime, or null if it was never used to log in. */
  lastUsedAt: string | null;
}
