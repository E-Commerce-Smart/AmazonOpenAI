// The server-side e-mail function (owner: Alaa). The SMTP password lives ONLY here, as server secrets.
// Set the secrets once:  firebase functions:secrets:set SMTP_HOST   (and SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM)
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { createTransport } from 'nodemailer';
import type { Caller, MailMessage } from './email-types';
import { RateLimiter } from './rate-limit';
import { handleSendEmail } from './send-email';

initializeApp();

const smtpHost = defineSecret('SMTP_HOST');
const smtpPort = defineSecret('SMTP_PORT');
const smtpUser = defineSecret('SMTP_USER');
const smtpPass = defineSecret('SMTP_PASS');
const smtpFrom = defineSecret('SMTP_FROM');

const rateLimiter = new RateLimiter();

async function sendThroughSmtp(message: MailMessage): Promise<void> {
  const port = Number(smtpPort.value());
  const transport = createTransport({
    host: smtpHost.value(),
    port,
    secure: port === 465,
    auth: { user: smtpUser.value(), pass: smtpPass.value() },
  });
  await transport.sendMail({ from: smtpFrom.value(), ...message });
}

/** Checks the token, then reads the role and status of the user from the `users` collection (the browser cannot fake them). */
async function verifyFirebaseCaller(token: string): Promise<Caller> {
  const decoded = await getAuth().verifyIdToken(token);
  const snapshot = await getDatabase().ref('data/users').orderByChild('uid').equalTo(decoded.uid).get();
  const profiles = Object.values((snapshot.val() ?? {}) as Record<string, { role?: string; status?: string }>);
  return { uid: decoded.uid, email: decoded.email, role: profiles[0]?.role, status: profiles[0]?.status };
}

export const sendEmail = onRequest(
  {
    region: 'europe-west1',
    secrets: [smtpHost, smtpPort, smtpUser, smtpPass, smtpFrom],
    cors: true,
    maxInstances: 5,
  },
  async (request, response) => {
    // Never log the body: it contains e-mail addresses and personal data.
    const result = await handleSendEmail(
      { method: request.method, authorizationHeader: request.headers.authorization, body: request.body },
      { verifyCaller: verifyFirebaseCaller, sendMail: sendThroughSmtp, rateLimiter },
    );
    response.status(result.status).json(result.body);
  },
);

export { createCheckoutSession, stripeWebhook } from './stripe-checkout';
