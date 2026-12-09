// OWNER: Wadea (wadea) — puts the sample collections of mock-data/ into Firebase Realtime Database (data/<collection>/<id>).
//
//   npm run seed -- https://<project>-default-rtdb.<region>.firebasedatabase.app     (writes to the database)
//   npm run seed -- --file                                                          (only writes mock-data/database.json, for the console's "Import JSON")
//
// It refuses to write when data/ already has something, so it can never overwrite real data.
// Writing without a login only works while the database rules are open (a new database in test mode).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MOCK_DATA_FOLDER = 'mock-data';

/** Builds { products: { "1": {...}, "2": {...} }, ... } from the sample files (each file is a list of rows with an id). */
function buildDatabase() {
  const data = {};
  for (const fileName of readdirSync(MOCK_DATA_FOLDER).filter((name) => name.endsWith('.json') && name !== 'database.json')) {
    const collection = fileName.replace('.json', '');
    const rows = JSON.parse(readFileSync(join(MOCK_DATA_FOLDER, fileName), 'utf8'));
    data[collection] = Object.fromEntries(rows.map((row) => [row.id, row]));
  }
  return { data };
}

async function seed(databaseUrl) {
  const baseUrl = databaseUrl.replace(/\/+$/, '');

  const existing = await fetch(`${baseUrl}/data.json?shallow=true`);
  if (!existing.ok) throw new Error(`Cannot read the database (${existing.status}). Check the URL and that the rules allow it.`);
  if ((await existing.json()) !== null) throw new Error('data/ is not empty. Nothing was written. Delete it in the console first if you really want to start again.');

  const { data } = buildDatabase();
  const response = await fetch(`${baseUrl}/data.json`, { method: 'PUT', body: JSON.stringify(data) });
  if (!response.ok) throw new Error(`The database refused the write (${response.status}). Its rules must be open for this one step.`);
  console.log(`✔ Wrote ${Object.keys(data).length} collections to ${baseUrl}/data`);
}

const argument = process.argv[2];
if (argument === '--file') {
  writeFileSync(join(MOCK_DATA_FOLDER, 'database.json'), JSON.stringify(buildDatabase(), null, 2));
  console.log('✔ Wrote mock-data/database.json (import it in the Firebase console: Realtime Database, three dots, Import JSON).');
} else if (argument && argument.startsWith('https://')) {
  seed(argument).catch((error) => {
    console.error(`✖ ${error.message}`);
    process.exit(1);
  });
} else {
  console.error('Usage: npm run seed -- <databaseURL>   or   npm run seed -- --file');
  process.exit(1);
}
