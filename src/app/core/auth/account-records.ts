// OWNER: Eyad (eyad) — builds the database records that are created when somebody registers.
// Kept as plain functions (no Angular) so they are easy to read and to test.
import type { NewCompany } from '@data/models/company.model';
import type { NewUser, User } from '@data/models/user.model';

/** The roles a person may choose by themselves. 'admin' is NEVER in this list: admins are set directly in the database. */
export const SELF_SERVICE_ROLES = ['customer', 'company', 'provider'] as const;
export type SelfServiceRole = (typeof SELF_SERVICE_ROLES)[number];

export interface CompanyDetails {
  name: string;
  city: string;
  description: string;
  /** Empty text when the person did not give a logo. */
  logoUrl: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  /** Empty text when the person did not give a phone. */
  phone: string;
  role: SelfServiceRole;
  /** Required for the roles 'company' and 'provider'. */
  company?: CompanyDetails;
}

export function isSelfServiceRole(role: string): role is SelfServiceRole {
  return (SELF_SERVICE_ROLES as readonly string[]).includes(role);
}

/** Companies and providers wait for an admin; customers can start right away. */
export function needsAdminApproval(role: SelfServiceRole): boolean {
  return role !== 'customer';
}

/** "Royal Events & Co." -> "royal-events-co". Arabic-only names give an empty slug, so we fall back to "company". */
export function makeSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'company';
}

export function buildNewUser(uid: string, input: RegisterInput): NewUser {
  const phone = input.phone.trim();
  return {
    uid,
    email: input.email,
    displayName: input.displayName,
    ...(phone ? { phone } : {}),
    role: input.role,
    status: needsAdminApproval(input.role) ? 'pending' : 'active',
    preferences: { language: 'en', currency: 'JOD' },
    biometric: { passkeyEnabled: false, faceEnabled: false },
  };
}

/** A customer profile for somebody who signed in (for example with Google) and has no `users` record yet. */
export function buildCustomerFromLogin(uid: string, email: string, displayName: string): NewUser {
  return buildNewUser(uid, { email, displayName, phone: '', password: '', role: 'customer' });
}

export function buildPendingCompany(ownerUserId: string, input: RegisterInput, company: CompanyDetails): NewCompany {
  const isServiceProvider = input.role === 'provider';
  return {
    ownerUserId,
    name: company.name,
    slug: makeSlug(company.name),
    // A first guess; the company can change it later in its profile page.
    kinds: [isServiceProvider ? 'service' : 'equipment'],
    logoUrl: company.logoUrl,
    coverUrl: '',
    description: company.description,
    businessType: isServiceProvider ? 'Service provider' : 'Equipment company',
    location: { city: company.city, address: '' },
    contact: { phone: input.phone.trim(), email: input.email },
    gallery: [],
    rating: { average: 0, count: 0 },
    stats: { productCount: 0, serviceCount: 0 },
    status: 'pending',
  };
}

/** Why somebody with this account status may not enter yet (or null when they may). */
export function blockedReasonFor(status: User['status']): 'pending-approval' | 'suspended' | 'rejected' | null {
  if (status === 'pending') return 'pending-approval';
  if (status === 'suspended') return 'suspended';
  if (status === 'rejected') return 'rejected';
  return null;
}
