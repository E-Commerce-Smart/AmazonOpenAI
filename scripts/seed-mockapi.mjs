// OWNER: Wadea (wadea) — copies our data into MockAPI (one resource per collection, see environment.mockApiUrl).
//
//   npm run seed:mockapi -- --check            shows how many rows each resource has (nothing is written)
//   npm run seed:mockapi                       copies the LIVE Firebase data (data/<collection>/<id>) into MockAPI
//   npm run seed:mockapi -- <file.json>        copies a saved export instead ({ "products": { "<id>": {...} }, ... })
//   add --dry-run to see what would be sent without sending it
//
// The Firebase collections (FIREBASE_COLLECTIONS: auth data and the ones bigger than MockAPI's 100-row limit) are NOT
// copied: they stay in Firebase. Their rows can point to MockAPI rows (users.companyId, reviews.targetId...), so the
// script writes them re-linked to the new ids in mockapi-copy/firebase-<collection>.local.json: import each file in the
// Firebase console (Realtime Database -> data/<collection> -> three dots -> Import JSON). Logging in is needed to write there.
// MockAPI gives every new row its own id (1, 2, 3...). Our rows point to each other by id (companyId, productId, ...),
// so the copy has two steps:
//   1. send every row and remember "old id -> new id"
//   2. replace every old id inside every row by its new id, and save the rows that changed
// It refuses to write into a resource that already has rows, so running it twice never makes duplicates.
// It also keeps a copy of the source data and the id map in mockapi-copy/ (*.local.json: never committed).
// Every resource must exist first: MockAPI dashboard -> project -> "New resource" with the collection name.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const ENVIRONMENT_FILE = 'src/environments/environment.ts';
const PAUSE_BETWEEN_CALLS_MS = 120; // be gentle: MockAPI answers 429 when called too fast
const WAIT_AFTER_TOO_MANY_MS = 3000;
const MAX_TRIES = 5;
// Stay in Firebase (same list as FIREBASE_COLLECTIONS in src/app/core/data-access/mock-api.repository.ts).
// Their ids do not change, so links to them (userId, ownerUserId...) stay right.
const FIREBASE_COLLECTIONS = ['users', 'orders', 'rentals', 'payments', 'aiRuns', 'notifications', 'reviews'];
const OUTPUT_FOLDER = 'mockapi-copy';

function saveLocalFile(name, value) {
  mkdirSync(OUTPUT_FOLDER, { recursive: true });
  const path = `${OUTPUT_FOLDER}/${name}.local.json`;
  writeFileSync(path, JSON.stringify(value, null, 2));
  return path;
}

/** Reads a string setting such as mockApiUrl: '...' from environment.ts, so the address is written in one place only. */
function readSetting(name) {
  const match = readFileSync(ENVIRONMENT_FILE, 'utf8').match(new RegExp(`${name}:\\s*'([^']+)'`));
  if (!match) throw new Error(`${name} was not found in ${ENVIRONMENT_FILE}`);
  return match[1].replace(/\/+$/, '');
}

/** The collections stored in MockAPI = the files in team/entities/, without the Firebase ones. */
function collectionNames() {
  return readdirSync('team/entities')
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.replace('.json', ''))
    .filter((name) => !FIREBASE_COLLECTIONS.includes(name));
}

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** One call to MockAPI, with a few retries when it says "too many requests". Returns the JSON answer or null for 404. */
async function callMockApi(method, url, body) {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    await pause(PAUSE_BETWEEN_CALLS_MS);
    const response = await fetch(url, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 429) {
      await pause(WAIT_AFTER_TOO_MANY_MS * attempt);
      continue;
    }
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${method} ${url} answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
    return response.json();
  }
  throw new Error(`${method} ${url}: MockAPI kept answering 429 (too many requests). Wait a minute and run again.`);
}

/** The data to copy: { collection: { id: row } }. */
async function loadSource(fileArgument) {
  if (fileArgument) return JSON.parse(readFileSync(fileArgument, 'utf8'));
  const databaseUrl = readSetting('databaseURL');
  const response = await fetch(`${databaseUrl}/data.json`);
  if (!response.ok) throw new Error(`Cannot read Firebase data (${response.status}).`);
  return (await response.json()) ?? {};
}

/** Replaces every text that is exactly an old id by its new id, anywhere inside the value. */
function replaceIds(value, newIdOf) {
  if (typeof value === 'string') return newIdOf.get(value) ?? value;
  if (Array.isArray(value)) return value.map((item) => replaceIds(item, newIdOf));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceIds(item, newIdOf)]));
  }
  return value;
}

async function check(baseUrl) {
  for (const collection of collectionNames()) {
    const rows = await callMockApi('GET', `${baseUrl}/${collection}`);
    console.log(`${collection.padEnd(20)} ${rows ? `${rows.length} rows` : 'empty or not created yet'}`);
  }
}

async function copy(baseUrl, fileArgument, isDryRun) {
  const source = await loadSource(fileArgument);
  if (!isDryRun) console.log(`✔ Backup of the source data: ${saveLocalFile('source-backup', source)}`);
  const known = new Set(collectionNames());
  const unknown = Object.keys(source).filter((collection) => !known.has(collection));
  if (unknown.length > 0) console.log(`⚠ Skipped (stays in Firebase, or not a collection of ours): ${unknown.join(', ')}`);

  const collections = Object.keys(source).filter((collection) => known.has(collection));
  for (const collection of collections) {
    const existing = await callMockApi('GET', `${baseUrl}/${collection}`);
    if (existing && existing.length > 0) {
      throw new Error(`${collection} already has ${existing.length} rows in MockAPI. Nothing was written. Empty it first if you really want to copy again.`);
    }
  }

  // Step 1: send every row, remember old id -> new id.
  const newIdOf = new Map();
  const saved = []; // { collection, row } as MockAPI stored it
  for (const collection of collections) {
    const rows = Object.entries(source[collection] ?? {}).filter(([, row]) => row && typeof row === 'object');
    console.log(`→ ${collection}: ${rows.length} rows`);
    for (const [oldId, row] of rows) {
      if (isDryRun) continue;
      const created = await callMockApi('POST', `${baseUrl}/${collection}`, { ...row, id: oldId });
      if (!created) throw new Error(`The resource "${collection}" does not exist in MockAPI. Create it in the dashboard, then run again.`);
      if (String(created.id) !== oldId) newIdOf.set(oldId, String(created.id));
      saved.push({ collection, row: created });
    }
  }
  if (isDryRun) {
    console.log('✔ Dry run: nothing was sent.');
    return;
  }

  // Step 2: point the links (companyId, productId, ...) at the new ids.
  let fixed = 0;
  for (const { collection, row } of saved) {
    const updated = replaceIds(row, newIdOf);
    if (JSON.stringify(updated) === JSON.stringify(row)) continue;
    await callMockApi('PUT', `${baseUrl}/${collection}/${row.id}`, updated);
    fixed += 1;
  }

  saveLocalFile('id-map', Object.fromEntries(newIdOf));

  // The Firebase collections keep their rows, but their links must point to the new MockAPI ids.
  for (const collection of FIREBASE_COLLECTIONS) {
    const rows = source[collection];
    if (!rows) continue;
    const relinked = replaceIds(rows, newIdOf);
    if (JSON.stringify(relinked) === JSON.stringify(rows)) continue;
    const path = saveLocalFile(`firebase-${collection}`, relinked);
    console.log(`▶ Import ${path} in the Firebase console at data/${collection} (its links now use the new ids).`);
  }

  const keptIds = newIdOf.size === 0 ? 'MockAPI kept our ids' : `${newIdOf.size} ids changed, ${fixed} rows re-linked`;
  console.log(`✔ Copied ${saved.length} rows into ${collections.length} resources (${keptIds}).`);
}

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const fileArgument = args.find((arg) => !arg.startsWith('--'));
const baseUrl = readSetting('mockApiUrl');

const job = args.includes('--check') ? check(baseUrl) : copy(baseUrl, fileArgument, isDryRun);
job.catch((error) => {
  console.error(`✖ ${error.message}`);
  process.exit(1);
});
