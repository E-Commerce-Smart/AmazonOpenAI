// OWNER: Wadea (wadea). Every path we use in Firebase Realtime Database, in ONE place (never type a path by hand).
// The matching security rules are in database.rules.json at the project root.

/** Realtime Database keys cannot contain these characters: . $ # [ ] / */
const FORBIDDEN_KEY_CHARACTERS = /[.$#[\]/]/;

function checkKey(key: string): string {
  if (key.length === 0 || FORBIDDEN_KEY_CHARACTERS.test(key)) {
    throw new Error(`"${key}" cannot be used as a Realtime Database key`);
  }
  return key;
}

export const databasePaths = {
  /** All rows of one collection (products, orders...). Each row is stored under its id. */
  collection: (name: string) => `data/${checkKey(name)}`,

  /** One row of a collection. */
  record: (name: string, id: string) => `data/${checkKey(name)}/${checkKey(id)}`,

  /** All fingerprint / Face ID credentials of one user. */
  passkeys: (uid: string) => `passkeys/${checkKey(uid)}`,

  /** One credential of one user. */
  passkey: (uid: string, credentialId: string) => `passkeys/${checkKey(uid)}/${checkKey(credentialId)}`,

  /** The one-time challenge for a passkey login. Written and read ONLY by the server (functions/), never by the browser. */
  passkeyChallenge: (uid: string) => `passkeyChallenges/${checkKey(uid)}`,
};
