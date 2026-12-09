// OWNER: Wadea (wadea) — LOCAL e-mail server for development. proxy.conf.mjs starts it together with `npm start`.
// The website posts to /api/email, the dev proxy forwards it here, and this server sends the e-mail through SMTP
// (for example Gmail) with the settings from the local .env file. So the SMTP password is never in the Angular code.
//
// It uses the same rules and templates as the real function in functions/src (Alaa's zone), with ONE difference:
// it does not check the Firebase login. It listens only on 127.0.0.1, so only your own computer can call it.
//
// .env settings (copy .env.example to .env):  SMTP_USER and SMTP_PASS are needed, the rest has a default.
// Without SMTP_USER / SMTP_PASS it does not fail: it only prints the e-mail in this terminal, like the old console mock.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { register } from 'node:module';

if (existsSync('.env')) process.loadEnvFile('.env');

const HOST = '127.0.0.1';
const PORT = Number(process.env.MAIL_SERVER_PORT ?? 3001);
const MAX_BODY_BYTES = 100_000;
const LOCAL_CALLER = { uid: 'local-dev', role: 'admin', status: 'active' };

register('./lib/ts-extensionless-hooks.mjs', import.meta.url);
const { handleSendEmail } = await import('../functions/src/send-email.ts');
const { RateLimiter } = await import('../functions/src/rate-limit.ts');

const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;
const smtpFrom = process.env.SMTP_FROM ?? (smtpUser ? `Smart Event Platform <${smtpUser}>` : '');

/** The SMTP connection is made only when the first e-mail is sent. Returns null when nodemailer or the settings are missing. */
let transport;
async function getTransport() {
  if (transport !== undefined) return transport;
  transport = null;
  if (!smtpUser || !smtpPass) return transport;
  try {
    const { createTransport } = await import('nodemailer');
    const port = Number(process.env.SMTP_PORT ?? 587);
    transport = createTransport({ host: process.env.SMTP_HOST ?? 'smtp.gmail.com', port, secure: port === 465, auth: { user: smtpUser, pass: smtpPass } });
  } catch {
    console.warn('[mail-server] nodemailer is not installed. Run `npm install`.');
  }
  return transport;
}

async function sendMail(message) {
  const mailTransport = await getTransport();
  if (!mailTransport) {
    console.info(`[mail-server] no SMTP settings in .env: not sent. Subject "${message.subject}" to ${message.to}`);
    return;
  }
  await mailTransport.sendMail({ from: smtpFrom, ...message });
  console.info(`[mail-server] sent "${message.subject}" to ${message.to}`);
}

const dependencies = { verifyCaller: async () => LOCAL_CALLER, sendMail, rateLimiter: new RateLimiter() };

function readBody(request) {
  return new Promise((resolve, reject) => {
    let text = '';
    request.on('data', (chunk) => {
      text += chunk;
      if (text.length > MAX_BODY_BYTES) {
        reject(new Error('too big'));
        request.destroy();
      }
    });
    request.on('end', () => resolve(text));
    request.on('error', reject);
  });
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const server = createServer(async (request, response) => {
  let result;
  try {
    const body = parseJson(await readBody(request));
    result = await handleSendEmail({ method: request.method ?? '', authorizationHeader: request.headers.authorization, body }, dependencies);
  } catch {
    result = { status: 400, body: { ok: false, error: 'Invalid request.' } };
  }
  response.writeHead(result.status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(result.body));
});

server.on('error', (error) => {
  console.warn(error.code === 'EADDRINUSE' ? `[mail-server] port ${PORT} is already in use: another mail server is probably running.` : `[mail-server] ${error.message}`);
  process.exit(0);
});

server.listen(PORT, HOST, () => {
  const mode = smtpUser && smtpPass ? `sending through ${process.env.SMTP_HOST ?? 'smtp.gmail.com'} as ${smtpUser}` : 'no SMTP settings in .env, so e-mails are only printed here';
  console.info(`[mail-server] http://${HOST}:${PORT} - ${mode}`);
});
