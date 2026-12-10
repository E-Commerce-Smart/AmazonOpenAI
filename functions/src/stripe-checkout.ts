// OWNER: Eyad (eyad) — the two Stripe functions (TEST mode only): createCheckoutSession and stripeWebhook.
// The keys live ONLY here, as server secrets. Set them once (the CLI asks for the value, never type it in a chat or a file):
//   firebase functions:secrets:set STRIPE_SECRET_KEY       (must start with sk_test_)
//   firebase functions:secrets:set STRIPE_WEBHOOK_SECRET   (starts with whsec_, shown when you add the webhook in Stripe)
// The address of our site comes from the parameter APP_BASE_URL (asked at deploy, e.g. https://my-shop.web.app).
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { defineSecret, defineString } from 'firebase-functions/params';
import { onRequest } from 'firebase-functions/v2/https';
import { RateLimiter } from './rate-limit';
import { createStripeCheckoutSession } from './stripe-api';
import { isTestSecretKey, isValidBaseUrl, isWebhookSecret, type PayableType } from './stripe-rules';
import { handleCreateSession } from './stripe-session';
import { changesAfterPayment, toPayableItem, type PayableItem } from './stripe-targets';
import { handleStripeWebhook, type StripePaymentRow } from './stripe-webhook';

// This file is loaded from index.ts, which may not have started the Admin SDK yet.
if (getApps().length === 0) initializeApp();

const stripeSecretKey = defineSecret('STRIPE_SECRET_KEY');
const stripeWebhookSecret = defineSecret('STRIPE_WEBHOOK_SECRET');
const appBaseUrl = defineString('APP_BASE_URL', { default: 'http://localhost:4200' });

const MAX_SESSIONS_PER_HOUR = 30;
const rateLimiter = new RateLimiter(MAX_SESSIONS_PER_HOUR);

const COLLECTION_OF: Record<PayableType, string> = { order: 'orders', rental: 'rentals' };
const rowPath = (type: PayableType, id: string): string => `data/${COLLECTION_OF[type]}/${id}`;

async function readItem(type: PayableType, id: string): Promise<PayableItem | null> {
  const snapshot = await getDatabase().ref(rowPath(type, id)).get();
  return toPayableItem(type, id, snapshot.val());
}

/** The row id of the profile in `users` (orders and rentals point to it with `userId`), found by the Firebase uid. */
async function findUserId(uid: string): Promise<string | null> {
  const snapshot = await getDatabase().ref('data/users').orderByChild('uid').equalTo(uid).get();
  const ids = Object.keys((snapshot.val() ?? {}) as Record<string, unknown>);
  return ids[0] ?? null;
}

export const createCheckoutSession = onRequest(
  { region: 'europe-west1', secrets: [stripeSecretKey], cors: true, maxInstances: 5 },
  async (request, response) => {
    const secretKey = stripeSecretKey.value();
    const baseUrl = appBaseUrl.value().replace(/\/+$/, '');
    if (!isTestSecretKey(secretKey) || !isValidBaseUrl(baseUrl)) {
      // Never accept a live key or a strange address: the project works in Stripe TEST mode only.
      console.error('Stripe is not set up correctly (need an sk_test_ key and a valid APP_BASE_URL).');
      response.status(500).json({ ok: false, error: 'Card payment is not available right now.' });
      return;
    }

    // Never log the body or the headers: they contain the login token.
    const result = await handleCreateSession(
      { method: request.method, authorizationHeader: request.headers.authorization, body: request.body },
      {
        verifyCaller: async (token) => ({ uid: (await getAuth().verifyIdToken(token)).uid }),
        findUserId,
        readItem,
        createSession: async (params) => {
          try {
            return await createStripeCheckoutSession(secretKey, params);
          } catch (error) {
            console.error('Stripe could not create the Checkout page.', error instanceof Error ? error.message : 'unknown error');
            throw error;
          }
        },
        appBaseUrl: baseUrl,
        rateLimiter,
      },
    );
    response.status(result.status).json(result.body);
  },
);

async function savePaymentOnce(payment: StripePaymentRow): Promise<boolean> {
  // The payment is saved under the Stripe session id: the same webhook twice can never make two payments.
  const outcome = await getDatabase()
    .ref(`data/payments/${payment.id}`)
    .transaction((current: unknown) => (current === null ? payment : undefined));
  return outcome.committed;
}

async function markPaid(item: PayableItem, paymentId: string, userId: string, nowIso: string): Promise<void> {
  const reference = getDatabase().ref(rowPath(item.type, item.id));
  const snapshot = await reference.get();
  const changes = changesAfterPayment(item.type, snapshot.val(), paymentId, userId, nowIso);
  if (changes) await reference.update(changes);
}

export const stripeWebhook = onRequest(
  { region: 'europe-west1', secrets: [stripeWebhookSecret], maxInstances: 5 },
  async (request, response) => {
    const webhookSecret = stripeWebhookSecret.value();
    if (!isWebhookSecret(webhookSecret)) {
      console.error('The Stripe webhook secret is not set (need a whsec_ value).');
      response.status(500).json({ ok: false, error: 'Not set up.' });
      return;
    }

    try {
      const result = await handleStripeWebhook(
        {
          method: request.method,
          signatureHeader: request.headers['stripe-signature'] as string | undefined,
          // The signature is calculated over the exact bytes Stripe sent, so we need the raw body.
          rawBody: request.rawBody.toString('utf8'),
        },
        { webhookSecret, nowSeconds: () => Math.floor(Date.now() / 1000), readItem, savePaymentOnce, markPaid },
      );
      response.status(result.status).json(result.body);
    } catch (error) {
      // A 500 makes Stripe send the event again later, which is what we want when the database was not reachable.
      console.error('Stripe webhook failed.', error instanceof Error ? error.message : 'unknown error');
      response.status(500).json({ ok: false, error: 'Please retry.' });
    }
  },
);
