import { describe, expect, it } from 'vitest';
import {
  blockedReasonFor,
  buildCustomerFromLogin,
  buildNewUser,
  buildPendingCompany,
  isSelfServiceRole,
  makeSlug,
  needsAdminApproval,
  type CompanyDetails,
  type RegisterInput,
} from './account-records';

const COMPANY: CompanyDetails = { name: 'Royal Events & Co.', city: 'Amman', description: 'Chairs and stages', logoUrl: 'https://example.com/logo.png' };

function input(changes: Partial<RegisterInput> = {}): RegisterInput {
  return { email: 'a@b.com', password: 'secret123', displayName: 'Omar', phone: ' 0791234567 ', role: 'company', company: COMPANY, ...changes };
}

describe('roles', () => {
  it('lets people choose customer, company or provider, never admin', () => {
    expect(isSelfServiceRole('customer')).toBe(true);
    expect(isSelfServiceRole('company')).toBe(true);
    expect(isSelfServiceRole('provider')).toBe(true);
    expect(isSelfServiceRole('admin')).toBe(false);
    expect(isSelfServiceRole('')).toBe(false);
  });

  it('asks an admin to approve companies and providers only', () => {
    expect(needsAdminApproval('customer')).toBe(false);
    expect(needsAdminApproval('company')).toBe(true);
    expect(needsAdminApproval('provider')).toBe(true);
  });
});

describe('makeSlug', () => {
  it('makes a clean url name', () => {
    expect(makeSlug('Royal Events & Co.')).toBe('royal-events-co');
    expect(makeSlug('  Stage   Masters 2026 ')).toBe('stage-masters-2026');
  });

  it('falls back to "company" when nothing usable is left (for example Arabic only)', () => {
    expect(makeSlug('شركة الفعاليات')).toBe('company');
  });
});

describe('buildNewUser', () => {
  it('makes customers active and companies pending', () => {
    expect(buildNewUser('uid', input({ role: 'customer' })).status).toBe('active');
    expect(buildNewUser('uid', input({ role: 'company' })).status).toBe('pending');
    expect(buildNewUser('uid', input({ role: 'provider' })).status).toBe('pending');
  });

  it('keeps a trimmed phone and leaves the field out when it is empty', () => {
    expect(buildNewUser('uid', input()).phone).toBe('0791234567');
    expect('phone' in buildNewUser('uid', input({ phone: '  ' }))).toBe(false);
  });

  it('never stores the password', () => {
    expect(JSON.stringify(buildNewUser('uid', input()))).not.toContain('secret123');
  });
});

describe('buildCustomerFromLogin', () => {
  it('makes an active customer', () => {
    const user = buildCustomerFromLogin('uid-9', 'lina@example.com', 'Lina');

    expect(user).toMatchObject({ uid: 'uid-9', email: 'lina@example.com', displayName: 'Lina', role: 'customer', status: 'active' });
  });
});

describe('buildPendingCompany', () => {
  it('is pending, owned by the user, and starts with empty counters', () => {
    const company = buildPendingCompany('user-1', input(), COMPANY);

    expect(company).toMatchObject({
      ownerUserId: 'user-1',
      name: 'Royal Events & Co.',
      slug: 'royal-events-co',
      status: 'pending',
      location: { city: 'Amman' },
      contact: { phone: '0791234567', email: 'a@b.com' },
      rating: { average: 0, count: 0 },
      stats: { productCount: 0, serviceCount: 0 },
    });
  });

  it('guesses the kind from the role', () => {
    expect(buildPendingCompany('u', input({ role: 'company' }), COMPANY).kinds).toEqual(['equipment']);
    expect(buildPendingCompany('u', input({ role: 'provider' }), COMPANY).kinds).toEqual(['service']);
  });
});

describe('blockedReasonFor', () => {
  it('lets active accounts in and explains why the others cannot enter', () => {
    expect(blockedReasonFor('active')).toBeNull();
    expect(blockedReasonFor('pending')).toBe('pending-approval');
    expect(blockedReasonFor('suspended')).toBe('suspended');
    expect(blockedReasonFor('rejected')).toBe('rejected');
  });
});
