import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebaseService } from '@core/firebase';
import { environment } from '@env/environment';
import { EmailService } from './email.service';

const REQUEST = { to: 'client@example.com', template: 'welcome', data: { name: 'Sara' } } as const;
const REAL_URL = 'https://example.test/sendEmail';

describe('EmailService', () => {
  const originalUrl = environment.emailApiUrl;
  let currentUser: { getIdToken: () => Promise<string> } | null;

  beforeEach(() => {
    currentUser = { getIdToken: async () => 'token-123' };
    TestBed.configureTestingModule({
      providers: [{ provide: FirebaseService, useValue: { auth: { get currentUser() { return currentUser; } } } }],
    });
  });

  afterEach(() => {
    environment.emailApiUrl = originalUrl;
    vi.unstubAllGlobals();
  });

  it('only logs while the url is still REPLACE_ME', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const result = await TestBed.inject(EmailService).send(REQUEST);
    expect(result.ok).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('posts the request with the Firebase token', async () => {
    environment.emailApiUrl = REAL_URL;
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchSpy);
    const result = await TestBed.inject(EmailService).send(REQUEST);
    expect(result.ok).toBe(true);
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe(REAL_URL);
    expect(options.headers.Authorization).toBe('Bearer token-123');
  });

  it('does not call the server for a visitor', async () => {
    environment.emailApiUrl = REAL_URL;
    currentUser = null;
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const result = await TestBed.inject(EmailService).send(REQUEST);
    expect(result.ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('returns the error text of the server', async () => {
    environment.emailApiUrl = REAL_URL;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429, json: async () => ({ error: 'Too many e-mails, try again later.' }) }));
    const result = await TestBed.inject(EmailService).send(REQUEST);
    expect(result).toEqual({ ok: false, error: 'Too many e-mails, try again later.' });
  });

  it('returns ok:false when the network fails', async () => {
    environment.emailApiUrl = REAL_URL;
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const result = await TestBed.inject(EmailService).send(REQUEST);
    expect(result.ok).toBe(false);
  });
});
