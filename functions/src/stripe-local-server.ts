// OWNER: Eyad (eyad) — a small server for testing Stripe on YOUR OWN computer, without Firebase Functions (no Blaze plan).
// It does the same job as the two cloud functions: opens the Stripe page, then writes the payment ONCE when Stripe says
// "paid". Instead of a webhook it asks Stripe every few seconds, so no Stripe CLI and no public address are needed.
// Start it with:   npm --prefix functions run build   then   node --env-file=.env functions/lib/stripe-local-server.js
// It only listens on 127.0.0.1, only accepts a Stripe TEST key (sk_test_) and only talks to the website on localhost.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { RateLimiter } from './rate-limit';
import { createStripeCheckoutSession, retrieveStripeCheckoutSession, type StripeSessionStatus } from './stripe-api';
import { isTestSecretKey, isValidBaseUrl, type PayableType } from './stripe-rules';
import { handleCreateSession } from './stripe-session';
import { changesAfterPayment, toPayableItem, type PayableItem } from './stripe-targets';
import { settlePaidSession, type SettleDependencies, type StripePaymentRow } from './stripe-webhook';

export const LOCAL_PORT = 4242;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_SESSIONS_PER_HOUR = 30;
// A login token lives one hour, and the payment must be written with it, so we stop watching before it runs out.
const WATCH_EVERY_MS = 3000;
const WATCH_FOR_MS = 20 * 60 * 1000;

const COLLECTION_OF: Record<PayableType, string> = { order: 'orders', rental: 'rentals' };

export interface LocalConfig {
  stripeSecretKey: string;
  firebaseApiKey: string;
  databaseUrl: string;
  appBaseUrl: string;
}

/** Checks the Firebase login token and returns the uid. Uses Google's public "lookup" call, so no admin key is needed. */
export async function lookupUid(apiKey: string, idToken: string, fetchFunction: typeof fetch = fetch): Promise<string> {
  const response = await fetchFunction(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  if (!response.ok) throw new Error('login not valid');
  const answer = (await response.json()) as { users?: Array<{ localId?: unknown; disabled?: unknown }> };
  const user = answer.users?.length === 1 ? answer.users[0] : undefined;
  if (!user || typeof user.localId !== 'string' || user.disabled === true) throw new Error('login not valid');
  return user.localId;
}

/** The short reason the database gives with an error (it never contains our token). */
async function readErrorText(response: Response): Promise<string> {
  try {
    const answer = (await response.json()) as { error?: unknown };
    return typeof answer.error === 'string' ? answer.error.slice(0, 160) : '';
  } catch {
    return '';
  }
}

/** The Realtime Database through its REST address, acting as the logged-in customer (the same rights the website has). */
export class RealtimeRest {
  constructor(
    private readonly databaseUrl: string,
    private readonly idToken: string,
    private readonly fetchFunction: typeof fetch = fetch,
  ) {}

  private address(path: string, extra = ''): string {
    return `${this.databaseUrl.replace(/\/+$/, '')}/${path}.json?auth=${encodeURIComponent(this.idToken)}${extra}`;
  }

  async get(path: string, extra = ''): Promise<unknown> {
    const response = await this.fetchFunction(this.address(path, extra));
    if (!response.ok) throw new Error(`database read failed (${response.status}) ${await readErrorText(response)}`.trim());
    return response.json();
  }

  /** Writes only when nothing is there yet. Returns false when the row already exists (the payment was saved before). */
  async putIfAbsent(path: string, value: unknown): Promise<boolean> {
    const response = await this.fetchFunction(this.address(path), {
      method: 'PUT',
      headers: { 'if-match': 'null_etag', 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });
    if (response.status === 412) return false;
    if (!response.ok) throw new Error(`database write failed (${response.status})`);
    return true;
  }

  async patch(path: string, changes: Record<string, unknown>): Promise<void> {
    const response = await this.fetchFunction(this.address(path), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    });
    if (!response.ok) throw new Error(`database update failed (${response.status})`);
  }
}

const rowPath = (type: PayableType, id: string): string => `data/${COLLECTION_OF[type]}/${id}`;

async function readItem(database: RealtimeRest, type: PayableType, id: string): Promise<PayableItem | null> {
  return toPayableItem(type, id, await database.get(rowPath(type, id)));
}

/** The row id of the customer in `users`, found by the Firebase uid (orders point to it with `userId`). */
async function findUserId(database: RealtimeRest, uid: string): Promise<string | null> {
  let found: Record<string, unknown> | null;
  try {
    found = (await database.get('data/users', `&orderBy=${encodeURIComponent('"uid"')}&equalTo=${encodeURIComponent(JSON.stringify(uid))}&limitToFirst=1`)) as Record<string, unknown> | null;
  } catch {
    // The published database rules may not have the "uid" index yet: read all users and search, like the website does.
    const everyone = ((await database.get('data/users')) ?? {}) as Record<string, { uid?: unknown } | null>;
    found = Object.fromEntries(Object.entries(everyone).filter(([, user]) => user?.uid === uid));
  }
  return Object.keys(found ?? {})[0] ?? null;
}

/** The three database actions the payment rules need, done as this customer. */
export function settleDependencies(database: RealtimeRest): SettleDependencies {
  return {
    readItem: (type, id) => readItem(database, type, id),
    savePaymentOnce: (payment: StripePaymentRow) => database.putIfAbsent(`data/payments/${payment.id}`, payment),
    markPaid: async (item, paymentId, userId, nowIso) => {
      const path = rowPath(item.type, item.id);
      const changes = changesAfterPayment(item.type, await database.get(path), paymentId, userId, nowIso);
      if (changes) await database.patch(path, changes);
    },
  };
}

export interface WatchOptions {
  stripeSecretKey: string;
  sessionId: string;
  deps: SettleDependencies;
  fetchFunction?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  everyMs?: number;
  forMs?: number;
  log?: (message: string) => void;
}

/** Asks Stripe about the page until the customer paid (then writes the payment) or the time is over. Returns what happened. */
export async function watchUntilPaid(options: WatchOptions): Promise<string> {
  const { stripeSecretKey, sessionId, deps, fetchFunction = fetch, everyMs = WATCH_EVERY_MS, forMs = WATCH_FOR_MS, log = console.log } = options;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  for (let waited = 0; waited <= forMs; waited += everyMs) {
    let session: StripeSessionStatus;
    try {
      session = await retrieveStripeCheckoutSession(stripeSecretKey, sessionId, fetchFunction);
    } catch {
      log('Stripe did not answer, trying again');
      await sleep(everyMs);
      continue;
    }
    if (session.livemode) return 'live-mode-refused';
    if (session.payment_status === 'paid') {
      try {
        const result = await settlePaidSession(session, deps);
        log(`Payment ${sessionId}: ${result}`);
        return result;
      } catch (error) {
        log(`Payment ${sessionId} could not be saved: ${error instanceof Error ? error.message : 'unknown error'}`);
        return 'save-failed';
      }
    }
    await sleep(everyMs);
  }
  return 'timed-out';
}

export interface LocalRequest {
  method: string;
  path: string;
  origin: string | undefined;
  authorization: string | undefined;
  body: unknown;
}

export interface LocalResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

const isLocalOrigin = (origin: string | undefined): origin is string => !!origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

export interface LocalDependencies {
  config: LocalConfig;
  fetchFunction?: typeof fetch;
  /** Starts watching a new Checkout page. Tests give a fake. */
  startWatching?: (sessionId: string, deps: SettleDependencies) => void;
  rateLimiter?: RateLimiter;
}

/** The whole job of the local server for one request (no network of its own: easy to test). */
export async function handleLocalRequest(request: LocalRequest, dependencies: LocalDependencies): Promise<LocalResponse> {
  const { config, fetchFunction = fetch } = dependencies;
  const rateLimiter = dependencies.rateLimiter ?? new RateLimiter(MAX_SESSIONS_PER_HOUR);
  const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
  if (isLocalOrigin(request.origin)) {
    headers['Access-Control-Allow-Origin'] = request.origin;
    headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
    headers['Access-Control-Allow-Methods'] = 'POST, GET, OPTIONS';
  }
  const reply = (status: number, body: unknown): LocalResponse => ({ status, headers, body });

  if (request.method === 'OPTIONS') return reply(204, null);
  if (request.method === 'GET' && request.path === '/health') return reply(200, { ok: true, mode: 'stripe-local-test' });
  if (request.path !== '/createCheckoutSession') return reply(404, { ok: false, error: 'Not found.' });
  // Only the website on this computer may call it (a page on another site is refused).
  if (request.origin !== undefined && !isLocalOrigin(request.origin)) return reply(403, { ok: false, error: 'Not allowed.' });

  const token = request.authorization?.startsWith('Bearer ') ? request.authorization.slice('Bearer '.length).trim() : '';
  const database = new RealtimeRest(config.databaseUrl, token, fetchFunction);
  const result = await handleCreateSession(
    { method: request.method, authorizationHeader: request.authorization, body: request.body },
    {
      verifyCaller: async (idToken) => ({ uid: await lookupUid(config.firebaseApiKey, idToken, fetchFunction) }),
      findUserId: (uid) => findUserId(database, uid),
      readItem: (type, id) => readItem(database, type, id),
      createSession: async (params) => {
        const session = await createStripeCheckoutSession(config.stripeSecretKey, params, fetchFunction);
        dependencies.startWatching?.(session.id, settleDependencies(database));
        return session;
      },
      appBaseUrl: config.appBaseUrl,
      rateLimiter,
    },
  );
  return reply(result.status, result.body);
}

/** Reads the public Firebase settings from the website's own environment file (they are public by design). */
function readFirebaseSetting(name: 'apiKey' | 'databaseURL'): string {
  try {
    const text = readFileSync('src/environments/environment.ts', 'utf8');
    return new RegExp(`${name}:\\s*'([^']+)'`).exec(text)?.[1] ?? '';
  } catch {
    return '';
  }
}

export function readLocalConfig(env: NodeJS.ProcessEnv): LocalConfig {
  const config: LocalConfig = {
    stripeSecretKey: env['STRIPE_SECRET_KEY'] ?? '',
    firebaseApiKey: env['FIREBASE_API_KEY'] || readFirebaseSetting('apiKey'),
    databaseUrl: env['FIREBASE_DATABASE_URL'] || readFirebaseSetting('databaseURL'),
    appBaseUrl: (env['APP_BASE_URL'] || 'http://localhost:4200').replace(/\/+$/, ''),
  };
  // Never a live key, never a strange address: this project works in Stripe TEST mode only.
  if (!isTestSecretKey(config.stripeSecretKey)) throw new Error('STRIPE_SECRET_KEY must be a Stripe TEST key (it starts with sk_test_). Put it in your .env file.');
  if (!isValidBaseUrl(config.appBaseUrl) || !config.appBaseUrl.startsWith('http://localhost')) throw new Error('APP_BASE_URL must be http://localhost:<port>.');
  if (!config.firebaseApiKey || !config.databaseUrl) throw new Error('Could not read the Firebase settings from src/environments/environment.ts. Run this from the project folder.');
  return config;
}

function readBody(request: import('node:http').IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('too big'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try {
        resolve(chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(new Error('invalid json'));
      }
    });
    request.on('error', reject);
  });
}

export function startLocalServer(config: LocalConfig): void {
  const dependencies: LocalDependencies = {
    config,
    rateLimiter: new RateLimiter(MAX_SESSIONS_PER_HOUR),
    startWatching: (sessionId, deps) => {
      console.log(`Waiting for the payment ${sessionId} ...`);
      void watchUntilPaid({ stripeSecretKey: config.stripeSecretKey, sessionId, deps });
    },
  };

  const server = createServer((request, response) => {
    void (async () => {
      let result: LocalResponse;
      try {
        const body = request.method === 'POST' ? await readBody(request) : {};
        result = await handleLocalRequest(
          { method: request.method ?? 'GET', path: (request.url ?? '/').split('?')[0], origin: request.headers.origin, authorization: request.headers.authorization, body },
          dependencies,
        );
      } catch (error) {
        console.error('Request failed:', error instanceof Error ? error.message : 'unknown error');
        result = { status: 400, headers: { 'Cache-Control': 'no-store' }, body: { ok: false, error: 'Invalid request.' } };
      }
      response.writeHead(result.status, { 'Content-Type': 'application/json', ...result.headers });
      response.end(result.body === null ? undefined : JSON.stringify(result.body));
    })();
  });
  // Loopback only: nobody else on the network can reach it.
  server.listen(LOCAL_PORT, '127.0.0.1', () => console.log(`Stripe test server is ready at http://127.0.0.1:${LOCAL_PORT} (TEST mode, no Firebase Functions needed)`));
}

if (require.main === module) startLocalServer(readLocalConfig(process.env));
