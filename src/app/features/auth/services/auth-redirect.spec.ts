import { describe, expect, it } from 'vitest';
import { roleHomeUrl, safeReturnUrl } from './auth-redirect';

describe('roleHomeUrl', () => {
  it('sends each role to its own home', () => {
    expect(roleHomeUrl('customer')).toBe('/');
    expect(roleHomeUrl('company')).toBe('/seller');
    expect(roleHomeUrl('provider')).toBe('/seller');
    expect(roleHomeUrl('admin')).toBe('/admin');
  });
});

describe('safeReturnUrl', () => {
  it('accepts a path inside the app, with its query', () => {
    expect(safeReturnUrl('/events')).toBe('/events');
    expect(safeReturnUrl('/products?search=chair')).toBe('/products?search=chair');
  });

  it('refuses everything that could leave the app', () => {
    expect(safeReturnUrl('https://evil.com')).toBeNull();
    expect(safeReturnUrl('//evil.com')).toBeNull();
    expect(safeReturnUrl('/\\evil.com')).toBeNull();
    expect(safeReturnUrl('events')).toBeNull();
  });

  it('refuses a missing or empty value', () => {
    expect(safeReturnUrl(null)).toBeNull();
    expect(safeReturnUrl('')).toBeNull();
  });
});
