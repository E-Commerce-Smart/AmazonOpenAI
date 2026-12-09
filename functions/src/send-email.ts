import type { Caller, MailMessage } from './email-types';
import { canSendEmail } from './permissions';
import { RateLimiter } from './rate-limit';
import { renderEmail } from './templates';
import { parseEmailRequest } from './validation';

/** The two things that need the outside world. They are given in, so tests can use fakes. */
export interface SendEmailDependencies {
  /** Checks the Firebase ID token and returns who is calling (uid, e-mail, role, status). Throws when the token is not valid. */
  verifyCaller: (token: string) => Promise<Caller>;
  /** Sends one e-mail through SMTP. */
  sendMail: (message: MailMessage) => Promise<void>;
  rateLimiter: RateLimiter;
}

export interface SendEmailInput {
  method: string;
  authorizationHeader: string | undefined;
  body: unknown;
}

export interface SendEmailOutput {
  status: number;
  body: { ok: boolean; error?: string };
}

function fail(status: number, error: string): SendEmailOutput {
  return { status, body: { ok: false, error } };
}

function readBearerToken(authorizationHeader: string | undefined): string | undefined {
  if (!authorizationHeader?.startsWith('Bearer ')) return undefined;
  const token = authorizationHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : undefined;
}

/** The whole job of the sendEmail function: POST only, logged-in users only, known template, allowed sender, rate limit, then send. */
export async function handleSendEmail(input: SendEmailInput, deps: SendEmailDependencies): Promise<SendEmailOutput> {
  if (input.method !== 'POST') return fail(405, 'Use POST.');

  const token = readBearerToken(input.authorizationHeader);
  if (!token) return fail(401, 'Login required.');

  let caller: Caller;
  try {
    caller = await deps.verifyCaller(token);
  } catch {
    return fail(401, 'Login required.');
  }

  const { request, error } = parseEmailRequest(input.body);
  if (!request) return fail(400, error ?? 'Invalid request.');

  if (!canSendEmail(caller, request.template, request.to)) return fail(403, 'You are not allowed to send this e-mail.');

  if (!deps.rateLimiter.tryConsume(caller.uid)) return fail(429, 'Too many e-mails, try again later.');

  try {
    await deps.sendMail(renderEmail(request.template, request.to, request.data));
  } catch {
    // Do not put the reason in the answer: it could show server details.
    return fail(502, 'The e-mail could not be sent.');
  }
  return { status: 200, body: { ok: true } };
}
