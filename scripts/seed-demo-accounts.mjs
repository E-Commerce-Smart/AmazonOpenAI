// OWNER: Wadea (wadea) — DEMO accounts + demo events, so every role can be tried without registering by hand.
//
//   1. Passwords live ONLY in demo-data/accounts.local.json (git-ignored, never committed). Copy
//      demo-data/accounts.local.example.json to that name and choose a password per email.
//   2. Run (use your own admin login; it is only used on your machine to write the records):
//        $env:DEMO_ADMIN_EMAIL="you@example.com"; $env:DEMO_ADMIN_PASSWORD="..."; npm run seed:accounts
//
// Safe to run twice: an existing Firebase account is signed in instead of created again, records are overwritten
// with the same values and nothing else is deleted. The demo company records come from `npm run seed:demo` (run it first).
import { readFileSync, existsSync } from 'node:fs';

const environmentText = readFileSync('src/environments/environment.ts', 'utf8');
const API_KEY = /apiKey:\s*'([^']+)'/.exec(environmentText)?.[1];
const DATABASE_URL = /databaseURL:\s*'([^']+)'/.exec(environmentText)?.[1];
const AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts';
const NOW = new Date().toISOString();

// role: customer | company | provider | admin. companyId = a record created by `npm run seed:demo`.
const ACCOUNTS = [
  { email: 'omar.khalil@venuekit-demo.test', name: 'Omar Khalil', role: 'admin', status: 'active' },
  { email: 'rami.haddad@venuekit-demo.test', name: 'Rami Haddad', role: 'company', status: 'active', companyId: 'demo-company-1' },
  { email: 'dana.nasser@venuekit-demo.test', name: 'Dana Nasser', role: 'company', status: 'active', companyId: 'demo-company-2' },
  { email: 'yousef.almasri@venuekit-demo.test', name: 'Yousef Al-Masri', role: 'provider', status: 'active', companyId: 'demo-company-3' },
  { email: 'hala.qasem@venuekit-demo.test', name: 'Hala Qasem', role: 'provider', status: 'active', companyId: 'demo-company-5' },
  { email: 'khaled.sweidan@venuekit-demo.test', name: 'Khaled Sweidan', role: 'provider', status: 'active', companyId: 'demo-company-7' },
  { email: 'samer.odeh@venuekit-demo.test', name: 'Samer Odeh', role: 'company', status: 'pending', companyId: 'demo-company-9' }, // waits for approval
  { email: 'nour.barakat@venuekit-demo.test', name: 'Nour Barakat', role: 'company', status: 'suspended', companyId: 'demo-company-10' }, // blocked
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

async function write(method, path, token, body) {
  const response = await fetch(`${DATABASE_URL}/${path}.json?auth=${token}`, { method, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${await response.text()}`);
}

function buildUser(account, uid) {
  return {
    id: userKey(account), createdAt: NOW, updatedAt: NOW, uid, email: account.email, displayName: account.name,
    role: account.role, status: account.status, ...(account.companyId ? { companyId: account.companyId } : {}),
    preferences: { language: 'en', currency: 'JOD' }, biometric: { passkeyEnabled: false, faceEnabled: false },
  };
}

function buildEvent(owner, template, index) {
  const start = new Date(Date.parse(template.start) + index * 7 * 86_400_000).toISOString().slice(0, 10);
  const end = new Date(Date.parse(start) + 86_400_000).toISOString().slice(0, 10);
  const share = (part) => Math.round(template.budget * part);
  return {
    id: `demo-event-${slug(owner.email)}-${index + 1}`, createdAt: NOW, updatedAt: NOW, userId: userKey(owner),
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

async function main() {
  const adminEmail = process.env.DEMO_ADMIN_EMAIL;
  const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
  if (!API_KEY || !DATABASE_URL) throw new Error('Could not read apiKey / databaseURL from src/environments/environment.ts');
  if (!adminEmail || !adminPassword) throw new Error('Set DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD (your own admin login) first.');
  if (!existsSync('demo-data/accounts.local.json')) throw new Error('Create demo-data/accounts.local.json from accounts.local.example.json first (passwords are never committed).');
  const passwords = JSON.parse(readFileSync('demo-data/accounts.local.json', 'utf8'));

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
    await write('PUT', `data/users/${userKey(account)}`, token, buildUser(account, logins.get(account.email).uid));
    if (account.companyId) await write('PATCH', `data/companies/${account.companyId}`, token, { ownerUserId: userKey(account) });
  }
  const customers = ACCOUNTS.filter((account) => account.role === 'customer');
  for (const [customerIndex, customer] of customers.entries()) {
    for (const index of [0, 1]) {
      const event = buildEvent(customer, EVENT_TEMPLATES[(customerIndex + index) % EVENT_TEMPLATES.length], index);
      await write('PUT', `data/events/${event.id}`, token, event);
    }
  }
  const demoAdmin = ACCOUNTS.find((account) => account.role === 'admin');
  console.log(`\nDone: ${ACCOUNTS.length} accounts, ${customers.length * 2} events.`);
  console.log(`LAST STEP (only you can do it, rules block it from the app): Firebase console > Realtime Database > add  admins/${logins.get(demoAdmin.email).uid} = true  to make ${demoAdmin.email} an admin.`);
}

main().catch((error) => { console.error('✖', error.message); process.exit(1); });
