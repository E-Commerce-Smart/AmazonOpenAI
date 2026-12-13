// OWNER: Wadea (wadea) — copies orders, rentals and payments from MockAPI into Firebase (data/<collection>/<id>).
// They moved to Firebase so the Stripe server (functions/src/stripe*.ts) can find and mark them paid.
//
//   Check first (changes nothing, needs no password):  node scripts/move-orders-to-firebase.mjs --dry-run
//   Copy (your own login; it is only used on your machine):
//     $env:MOVE_EMAIL="you@example.com"; $env:MOVE_PASSWORD="..."; node scripts/move-orders-to-firebase.mjs
//
// Every row keeps its MockAPI id, so links between them (payment -> order, rental -> payment) still work.
// Safe to run twice: a row that is already in Firebase is skipped. Nothing is deleted from MockAPI.
import { readFileSync } from 'node:fs';

const COLLECTIONS = ['orders', 'rentals', 'payments'];

const environmentText = readFileSync('src/environments/environment.ts', 'utf8');
const readSetting = (name) => new RegExp(`${name}:\\s*'([^']+)'`).exec(environmentText)?.[1];
const API_KEY = readSetting('apiKey');
const DATABASE_URL = readSetting('databaseURL');
const MOCK_API_URL = readSetting('mockApiUrl');
const IS_DRY_RUN = process.argv.includes('--dry-run');

async function readMockApi(collection) {
  const response = await fetch(`${MOCK_API_URL}/${collection}`);
  if (response.status === 404) return []; // MockAPI answers 404 for an empty resource
  if (!response.ok) throw new Error(`MockAPI ${collection} -> ${response.status}`);
  return response.json();
}

async function signIn(email, password) {
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Login failed: ${data.error?.message}`);
  return data.idToken;
}

/** The ids already saved in Firebase (shallow = only the keys, not the rows). */
async function firebaseIds(collection, token) {
  const response = await fetch(`${DATABASE_URL}/data/${collection}.json?shallow=true&auth=${token}`);
  if (!response.ok) throw new Error(`Firebase read ${collection} -> ${response.status} (are the database rules published?)`);
  return Object.keys((await response.json()) ?? {});
}

async function saveRows(collection, rowsById, token) {
  const response = await fetch(`${DATABASE_URL}/data/${collection}.json?auth=${token}`, { method: 'PATCH', body: JSON.stringify(rowsById) });
  if (!response.ok) throw new Error(`Firebase write ${collection} -> ${response.status} ${await response.text()}`);
}

async function main() {
  if (!API_KEY || !DATABASE_URL || !MOCK_API_URL) throw new Error('Could not read apiKey / databaseURL / mockApiUrl from src/environments/environment.ts');

  if (IS_DRY_RUN) {
    for (const collection of COLLECTIONS) console.log(`${collection.padEnd(9)} ${(await readMockApi(collection)).length} rows in MockAPI`);
    console.log('\nDry run: nothing was changed.');
    return;
  }

  const email = process.env.MOVE_EMAIL;
  const password = process.env.MOVE_PASSWORD;
  if (!email || !password) throw new Error('Set MOVE_EMAIL and MOVE_PASSWORD (your own login) first.');
  const token = await signIn(email, password);

  for (const collection of COLLECTIONS) {
    const rows = await readMockApi(collection);
    const savedIds = new Set(await firebaseIds(collection, token));
    const newRows = rows.filter((row) => !savedIds.has(String(row.id)));
    if (newRows.length > 0) await saveRows(collection, Object.fromEntries(newRows.map((row) => [String(row.id), row])), token);
    console.log(`${collection.padEnd(9)} copied ${newRows.length}, already there ${rows.length - newRows.length}`);
  }
  console.log('\nDone. MockAPI still has the old copies; the website now reads these three from Firebase.');
}

main().catch((error) => { console.error('✖', error.message); process.exit(1); });
