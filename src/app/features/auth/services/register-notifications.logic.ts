// OWNER: Eyad (eyad) — the texts of the notifications that sign-up sends (no Angular, easy to unit test).
import type { User } from '@data/models/user.model';

const COMPANY_ROLES: Array<User['role']> = ['company', 'provider'];
/** The admin page where a company or provider is approved. */
export const WAITING_FOR_APPROVAL_LINK = '/admin/companies';

export interface NotificationText {
  title: string;
  body: string;
}

/** Companies and providers cannot log in until an admin approves them. */
export function needsApproval(user: Pick<User, 'role'>): boolean {
  return COMPANY_ROLES.includes(user.role);
}

/** The first notification of a new account. A company hears that it is waiting for the admin. */
export function welcomeText(user: Pick<User, 'role'>): NotificationText {
  if (needsApproval(user)) {
    return {
      title: 'Welcome to Smart Event',
      body: 'Thank you for registering. An admin will review your account, and you can log in as soon as it is approved.',
    };
  }
  return { title: 'Welcome to Smart Event', body: 'Your account is ready. Explore products, venues, catering and services for your next event.' };
}

/** The alert that every admin gets when a company or provider asks for approval. */
export function waitingForApprovalText(user: Pick<User, 'displayName' | 'role'>): NotificationText {
  const kind = user.role === 'provider' ? 'provider' : 'company';
  return { title: 'New account waiting for approval', body: `${user.displayName} registered as a ${kind} and is waiting for your approval.` };
}
