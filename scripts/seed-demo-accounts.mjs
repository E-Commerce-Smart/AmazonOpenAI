// OWNER: Wadea (wadea) — DEMO accounts + demo events, so every role can be tried without registering by hand.
//
//   1. Passwords live ONLY in demo-data/accounts.local.json (git-ignored, never committed). Copy
//      demo-data/accounts.local.example.json to that name and choose a password per email.
//   2. Check first (changes nothing, needs no password):  npm run seed:accounts -- --dry-run
//   3. Run (use your own admin login; it is only used on your machine to write the users in Firebase):
//        $env:DEMO_ADMIN_EMAIL="you@example.com"; $env:DEMO_ADMIN_PASSWORD="..."; npm run seed:accounts
//
// Where things go: the logins in Firebase Authentication, the users in Firebase (data/users), and the company owner
// link + the demo events in MockAPI (where companies and events live). The demo companies are found in MockAPI by name.
// Safe to run twice: an existing Firebase account is signed in instead of created again, users are overwritten with
// the same values, an event that already exists is skipped, and nothing is deleted.
import { readFileSync, existsSync } from 'node:fs';

const environmentText = readFileSync('src/environments/environment.ts', 'utf8');
const API_KEY = /apiKey:\s*'([^']+)'/.exec(environmentText)?.[1];
const DATABASE_URL = /databaseURL:\s*'([^']+)'/.exec(environmentText)?.[1];
const AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts';
const MOCK_API_URL = /mockApiUrl:\s*'([^']+)'/.exec(environmentText)?.[1];
const NOW = new Date().toISOString();
const IS_DRY_RUN = process.argv.includes('--dry-run');

// role: customer | company | provider | admin. company = the exact name of a demo company in MockAPI.
const ACCOUNTS = [
  { email: 'omar.khalil@venuekit-demo.test', name: 'Omar Khalil', role: 'admin', status: 'active' },
  { email: 'rami.haddad@venuekit-demo.test', name: 'Rami Haddad', role: 'company', status: 'active', company: 'Amman Event Rentals' },
  { email: 'dana.nasser@venuekit-demo.test', name: 'Dana Nasser', role: 'company', status: 'active', company: 'Petra Sound & Light' },
  { email: 'yousef.almasri@venuekit-demo.test', name: 'Yousef Al-Masri', role: 'provider', status: 'active', company: 'Jerash Garden Venues' },
  { email: 'hala.qasem@venuekit-demo.test', name: 'Hala Qasem', role: 'provider', status: 'active', company: 'Levant Table Catering' },
  { email: 'khaled.sweidan@venuekit-demo.test', name: 'Khaled Sweidan', role: 'provider', status: 'active', company: 'Cedar Event Planners' },
  { email: 'samer.odeh@venuekit-demo.test', name: 'Samer Odeh', role: 'company', status: 'pending', company: 'Zarqa Tents & Outdoor' }, // waits for approval
  { email: 'nour.barakat@venuekit-demo.test', name: 'Nour Barakat', role: 'company', status: 'suspended', company: 'Old City Decor' }, // blocked
  { email: 'lina.haddad@venuekit-demo.test', name: 'Lina Haddad', role: 'customer', status: 'active' },
  { email: 'mohammad.tarawneh@venuekit-demo.test', name: 'Mohammad Tarawneh', role: 'customer', status: 'active' },
  { email: 'sara.abuzaid@venuekit-demo.test', name: 'Sara Abu-Zaid', role: 'customer', status: 'active' },
  { email: 'ahmad.rawashdeh@venuekit-demo.test', name: 'Ahmad Rawashdeh', role: 'customer', status: 'active' },
];

const EVENT_TEMPLATES = [
  { name: 'Garden wedding', type: 'wedding', city: 'Amman', place: 'Jerash Garden Venues', start: '2027-03-20', attendees: 150, budget: 9000 },
  { name: 'Annual tech conference', type: 'conference', city: 'Amman', place: 'Abdali Conference Hall', start: '2027-04-12', attendees: 300, budget: 15000 },
  { name: 'Graduation party', type: 'graduation', city: 'Irbid', place: 'University Hall', start: '2027-06-25', attendees: 80, budget: 2500 },
  { name: 'Product launch', type: 'corporate', city: 'Aqaba', place: 'Red Sea Hotel', start: '2027-05-08', attendees: 120, budget: 7000 },
];

const slug = (email) => email.split('@')[0].replace(/[^a-z0-9]+/g, '-');
const userKey = (account) => `demo-user-${slug(account.email)}`;

async function post(path, body) {
  const response = await fetch(`${AUTH}:${path}?key=${API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, returnSecureToken: true }) });
  return { ok: response.ok, data: await response.json() };
}

/** Creates the Firebase login, or signs in when it already exists. Returns { uid, idToken }. */
async function ensureLogin(email, password, name) {
  const created = await post('signUp', { email, password });
  if (created.ok) {
    await post('update', { idToken: created.data.idToken, displayName: name });
    return { uid: created.data.localId, idToken: created.data.idToken, isNew: true };
  }
  if (created.data.error?.message !== 'EMAIL_EXISTS') throw new Error(`${email}: ${created.data.error?.message}`);
  const signedIn = await post('signInWithPassword', { email, password });
  if (!signedIn.ok) throw new Error(`${email}: account exists but the password in accounts.local.json does not match (${signedIn.data.error?.message})`);
  return { uid: signedIn.data.localId, idToken: signedIn.data.idToken, isNew: false };
}

/** Reads or writes MockAPI (no login: MockAPI is public). */
async function mockApi(method, path, body) {
  const response = await fetch(`${MOCK_API_URL}/${path}`, { method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (!response.ok) throw new Error(`MockAPI ${method} ${path} -> ${response.status}`);
  return response.json();
}

/** Finds the MockAPI id of every demo company by its name, so the script never depends on ids. */
async function findCompanyIds() {
  const companies = await mockApi('GET', 'companies');
  const idByName = new Map(companies.map((company) => [company.name, company.id]));
  for (const account of ACCOUNTS.filter((item) => item.company)) {
    if (!idByName.has(account.company)) throw new Error(`No company named "${account.company}" in MockAPI. Run npm run seed:mockapi first.`);
  }
  return idByName;
}

async function write(method, path, token, body) {
  const response = await fetch(`${DATABASE_URL}/${path}.json?auth=${token}`, { method, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${await response.text()}`);
}

function buildUser(account, uid, companyId) {
  return {
    id: userKey(account), createdAt: NOW, updatedAt: NOW, uid, email: account.email, displayName: account.name,
    role: account.role, status: account.status, ...(companyId ? { companyId } : {}),
    preferences: { language: 'en', currency: 'JOD' }, biometric: { passkeyEnabled: false, faceEnabled: false },
  };
}

function buildEvent(owner, template, index) {
  const start = new Date(Date.parse(template.start) + index * 7 * 86_400_000).toISOString().slice(0, 10);
  const end = new Date(Date.parse(start) + 86_400_000).toISOString().slice(0, 10);
  const share = (part) => Math.round(template.budget * part);
  return {
    createdAt: NOW, updatedAt: NOW, userId: userKey(owner),
    name: `${template.name} (${owner.name.split(' ')[0]})`, type: template.type, startDate: start, endDate: end,
    location: { name: template.place, address: `${template.place}, ${template.city}`, city: template.city },
    attendees: template.attendees, description: `Demo event for testing: ${template.name}.`,
    budget: { total: template.budget, currency: 'JOD', allocations: [
      { category: 'Venue', planned: share(0.35), actual: 0 }, { category: 'Catering', planned: share(0.3), actual: 0 },
      { category: 'Furniture & decor', planned: share(0.2), actual: 0 }, { category: 'Sound & lighting', planned: share(0.15), actual: 0 } ] },
    status: index === 0 ? 'planning' : 'draft',
    team: [{ userId: userKey(owner), email: owner.email, role: 'owner', permissions: ['edit'] }],
  };
}

/** The two demo events of every customer. */
function buildAllEvents() {
  const customers = ACCOUNTS.filter((account) => account.role === 'customer');
  return customers.flatMap((customer, customerIndex) =>
    [0, 1].map((index) => buildEvent(customer, EVENT_TEMPLATES[(customerIndex + index) % EVENT_TEMPLATES.length], index)),
  );
}

/** Shows what would be written, without logging in or changing anything. */
async function dryRun() {
  const idByName = await findCompanyIds();
  for (const account of ACCOUNTS) {
    const company = account.company ? `-> company ${idByName.get(account.company)} ${account.company}` : '';
    console.log(`${account.role.padEnd(9)} ${account.status.padEnd(9)} ${account.email} ${company}`);
  }
  console.log(`\nDry run: ${ACCOUNTS.length} accounts and ${buildAllEvents().length} events would be written. Nothing was changed.`);
}

async function main() {
  if (!API_KEY || !DATABASE_URL || !MOCK_API_URL) throw new Error('Could not read apiKey / databaseURL / mockApiUrl from src/environments/environment.ts');
  if (IS_DRY_RUN) return dryRun();
  const adminEmail = process.env.DEMO_ADMIN_EMAIL;
  const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) throw new Error('Set DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD (your own admin login) first.');
  if (!existsSync('demo-data/accounts.local.json')) throw new Error('Create demo-data/accounts.local.json from accounts.local.example.json first (passwords are never committed).');
  const passwords = JSON.parse(readFileSync('demo-data/accounts.local.json', 'utf8'));
  const idByName = await findCompanyIds();

  const logins = new Map();
  for (const account of ACCOUNTS) {
    const password = passwords[account.email];
    if (!password) throw new Error(`No password for ${account.email} in demo-data/accounts.local.json`);
    logins.set(account.email, await ensureLogin(account.email, password, account.name));
    console.log(`${logins.get(account.email).isNew ? 'created ' : 'exists  '} ${account.role.padEnd(9)} ${account.email}`);
  }

  const admin = await post('signInWithPassword', { email: adminEmail, password: adminPassword });
  if (!admin.ok) throw new Error(`Admin login failed: ${admin.data.error?.message}`);
  const token = admin.data.idToken;

  for (const account of ACCOUNTS) {
    const companyId = account.company ? idByName.get(account.company) : undefined;
    await write('PUT', `data/users/${userKey(account)}`, token, buildUser(account, logins.get(account.email).uid, companyId));
    if (companyId) {
      // MockAPI replaces the whole row on PUT, so send the full company with only the owner changed.
      const company = await mockApi('GET', `companies/${companyId}`);
      await mockApi('PUT', `companies/${companyId}`, { ...company, ownerUserId: userKey(account), updatedAt: NOW });
    }
  }

  const existingEvents = await mockApi('GET', 'events');
  const isAlreadySaved = (event) => existingEvents.some((saved) => saved.userId === event.userId && saved.name === event.name);
  const newEvents = buildAllEvents().filter((event) => !isAlreadySaved(event));
  for (const event of newEvents) await mockApi('POST', 'events', event);

  const demoAdmin = ACCOUNTS.find((account) => account.role === 'admin');
  console.log(`\nDone: ${ACCOUNTS.length} accounts, ${newEvents.length} new events.`);
  console.log(`LAST STEP (only you can do it, rules block it from the app): Firebase console > Realtime Database > add  admins/${logins.get(demoAdmin.email).uid} = true  to make ${demoAdmin.email} an admin.`);
}

main().catch((error) => { console.error('✖', error.message); process.exit(1); });
