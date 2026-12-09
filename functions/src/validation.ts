import { EMAIL_TEMPLATES, type EmailRequest, type EmailTemplate } from './email-types';

// One plain address only: no spaces, and none of  , ; < > ( ) " \ [ ]  (they can hide a second recipient).
const EMAIL_PATTERN = /^[^\s@,;<>()"\\[\]]+@[^\s@,;<>()"\\[\]]+\.[^\s@,;<>()"\\[\]]+$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_DATA_ENTRIES = 30;
const MAX_VALUE_LENGTH = 500;

export function isValidEmailAddress(address: unknown): address is string {
  return typeof address === 'string' && address.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(address);
}

export function isKnownTemplate(name: unknown): name is EmailTemplate {
  return typeof name === 'string' && (EMAIL_TEMPLATES as readonly string[]).includes(name);
}

/** Checks the JSON body the browser sent. Returns the clean request, or an error text. */
export function parseEmailRequest(body: unknown): { request?: EmailRequest; error?: string } {
  if (typeof body !== 'object' || body === null) return { error: 'Body must be a JSON object.' };
  const { to, template, data } = body as Record<string, unknown>;

  if (!isValidEmailAddress(to)) return { error: 'Invalid e-mail address.' };
  if (!isKnownTemplate(template)) return { error: 'Unknown template.' };
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { error: 'data must be an object.' };

  const entries = Object.entries(data as Record<string, unknown>);
  if (entries.length > MAX_DATA_ENTRIES) return { error: 'Too many data values.' };

  const cleanData: Record<string, string | number> = {};
  for (const [key, value] of entries) {
    const isSimpleValue = typeof value === 'string' || typeof value === 'number';
    if (!isSimpleValue) return { error: `data.${key} must be a string or a number.` };
    if (String(value).length > MAX_VALUE_LENGTH) return { error: `data.${key} is too long.` };
    cleanData[key] = value;
  }

  return { request: { to, template, data: cleanData } };
}
