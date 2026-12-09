import { describe, expect, it, vi } from 'vitest';
import type { Caller } from './email-types';
import { canSendEmail } from './permissions';
import { RateLimiter } from './rate-limit';
import { handleSendEmail, type SendEmailDependencies } from './send-email';
import { escapeHtml, renderEmail } from './templates';
import { isValidEmailAddress, parseEmailRequest } from './validation';

const GOOD_BODY = { to: 'client@example.com', template: 'welcome', data: { name: 'Sara' } };
const CUSTOMER: Caller = { uid: 'user-1', email: 'client@example.com', role: 'customer', status: 'active' };
const ADMIN: Caller = { uid: 'admin-1', email: 'admin@example.com', role: 'admin', status: 'active' };
const SELLER: Caller = { uid: 'seller-1', email: 'shop@example.com', role: 'company', status: 'active' };

function makeDeps(overrides: Partial<SendEmailDependencies> = {}): SendEmailDependencies {
  return {
    verifyCaller: vi.fn().mockResolvedValue(CUSTOMER),
    sendMail: vi.fn().mockResolvedValue(undefined),
    rateLimiter: new RateLimiter(),
    ...overrides,
  };
}

const goodInput = { method: 'POST', authorizationHeader: 'Bearer abc', body: GOOD_BODY };

describe('handleSendEmail', () => {
  it('sends the e-mail for a logged-in user', async () => {
    const deps = makeDeps();
    const result = await handleSendEmail(goodInput, deps);
    expect(result).toEqual({ status: 200, body: { ok: true } });
    expect(deps.sendMail).toHaveBeenCalledTimes(1);
  });

  it('rejects a request without a token (401) and sends nothing', async () => {
    const deps = makeDeps();
    const result = await handleSendEmail({ ...goodInput, authorizationHeader: undefined }, deps);
    expect(result.status).toBe(401);
    expect(deps.sendMail).not.toHaveBeenCalled();
  });

  it('rejects a token that Firebase does not accept (401)', async () => {
    const deps = makeDeps({ verifyCaller: vi.fn().mockRejectedValue(new Error('bad token')) });
    const result = await handleSendEmail(goodInput, deps);
    expect(result.status).toBe(401);
    expect(deps.sendMail).not.toHaveBeenCalled();
  });

  it('allows POST only (405)', async () => {
    const result = await handleSendEmail({ ...goodInput, method: 'GET' }, makeDeps());
    expect(result.status).toBe(405);
  });

  it('rejects an unknown template and a wrong address (400)', async () => {
    const unknownTemplate = await handleSendEmail({ ...goodInput, body: { ...GOOD_BODY, template: 'spam' } }, makeDeps());
    const wrongAddress = await handleSendEmail({ ...goodInput, body: { ...GOOD_BODY, to: 'not-an-email' } }, makeDeps());
    expect(unknownTemplate.status).toBe(400);
    expect(wrongAddress.status).toBe(400);
  });

  it('answers 429 when the user sent too many e-mails', async () => {
    const deps = makeDeps({ rateLimiter: new RateLimiter(2) });
    await handleSendEmail(goodInput, deps);
    await handleSendEmail(goodInput, deps);
    const third = await handleSendEmail(goodInput, deps);
    expect(third.status).toBe(429);
    expect(deps.sendMail).toHaveBeenCalledTimes(2);
  });

  it('answers 502 without details when SMTP fails', async () => {
    const deps = makeDeps({ sendMail: vi.fn().mockRejectedValue(new Error('smtp password wrong')) });
    const result = await handleSendEmail(goodInput, deps);
    expect(result.status).toBe(502);
    expect(JSON.stringify(result.body)).not.toContain('password');
  });
});

describe('handleSendEmail permissions', () => {
  it('answers 403 when a customer e-mails somebody else, and sends nothing', async () => {
    const deps = makeDeps();
    const result = await handleSendEmail({ ...goodInput, body: { ...GOOD_BODY, to: 'victim@example.com' } }, deps);
    expect(result.status).toBe(403);
    expect(deps.sendMail).not.toHaveBeenCalled();
  });

  it('answers 403 when a customer uses an admin-only template', async () => {
    const deps = makeDeps();
    const body = { ...GOOD_BODY, template: 'contact-reply', data: { reply: 'hi' } };
    const result = await handleSendEmail({ ...goodInput, body }, deps);
    expect(result.status).toBe(403);
    expect(deps.sendMail).not.toHaveBeenCalled();
  });

  it('lets an admin send an approval e-mail to a user', async () => {
    const deps = makeDeps({ verifyCaller: vi.fn().mockResolvedValue(ADMIN) });
    const body = { to: 'new-company@example.com', template: 'account-approved', data: { name: 'Shop' } };
    const result = await handleSendEmail({ ...goodInput, body }, deps);
    expect(result.status).toBe(200);
  });
});

describe('canSendEmail', () => {
  it('lets an approved company send a booking update to a customer', () => {
    expect(canSendEmail(SELLER, 'booking-update', 'customer@example.com')).toBe(true);
  });

  it('does not let a company send a welcome e-mail to another person', () => {
    expect(canSendEmail(SELLER, 'welcome', 'customer@example.com')).toBe(false);
  });

  it('does not let a pending company send to customers', () => {
    expect(canSendEmail({ ...SELLER, status: 'pending' }, 'booking-update', 'customer@example.com')).toBe(false);
  });

  it('does not care about upper or lower case in the own address', () => {
    expect(canSendEmail(CUSTOMER, 'welcome', 'Client@Example.com')).toBe(true);
  });

  it('refuses a caller without a profile', () => {
    expect(canSendEmail({ uid: 'x' }, 'welcome', 'a@b.com')).toBe(false);
  });
});

describe('RateLimiter', () => {
  it('lets the user send again after one hour', () => {
    let time = 0;
    const limiter = new RateLimiter(1, () => time);
    expect(limiter.tryConsume('u')).toBe(true);
    expect(limiter.tryConsume('u')).toBe(false);
    time = 60 * 60 * 1000 + 1;
    expect(limiter.tryConsume('u')).toBe(true);
  });

  it('counts every user separately', () => {
    const limiter = new RateLimiter(1);
    expect(limiter.tryConsume('a')).toBe(true);
    expect(limiter.tryConsume('b')).toBe(true);
  });
});

describe('isValidEmailAddress', () => {
  it('accepts a plain address', () => {
    expect(isValidEmailAddress('sara@example.com')).toBe(true);
  });

  it.each(['a@b.co,c', '<x@a.com>', 'a@b.co;c@d.co', 'a b@c.com', 'x@y', '"a"@b.com', 'a@b.com\r\nBcc: z@z.com'])(
    'rejects %s',
    (address) => {
      expect(isValidEmailAddress(address)).toBe(false);
    },
  );
});

describe('parseEmailRequest', () => {
  it('rejects data values that are not a string or a number', () => {
    const result = parseEmailRequest({ ...GOOD_BODY, data: { name: { evil: true } } });
    expect(result.error).toContain('data.name');
  });
});

describe('renderEmail', () => {
  it('fills the placeholders in English', () => {
    const message = renderEmail('order-confirmation', 'a@b.com', { name: 'Sara', orderNo: 'ORD-1', total: 120 });
    expect(message.subject).toBe('Order ORD-1 confirmed');
    expect(message.text).toContain('Hello Sara,');
    expect(message.text).toContain('Total: 120');
  });

  it('writes Arabic right-to-left when data.lang is ar', () => {
    const message = renderEmail('account-approved', 'a@b.com', { name: 'سارة', lang: 'ar' });
    expect(message.html).toContain('dir="rtl"');
    expect(message.subject).toBe('تمت الموافقة على حسابك');
  });

  it('escapes HTML so a user text cannot inject markup', () => {
    const message = renderEmail('contact-reply', 'a@b.com', { reply: '<script>alert(1)</script>' });
    expect(message.html).not.toContain('<script>');
    expect(escapeHtml('<b>')).toBe('&lt;b&gt;');
  });
});
