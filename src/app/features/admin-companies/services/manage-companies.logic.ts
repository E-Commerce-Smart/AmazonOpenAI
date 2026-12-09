// Page #53 Manage Companies — the small pure functions of the page (easy to test).
import type { EmailRequest } from '@core/email/email.service';
import type { NewAppNotification } from '@data/models/app-notification.model';
import type { Company } from '@data/models/company.model';
import type { User } from '@data/models/user.model';

export type CompanyStatus = Company['status'];
export type CompanyAction = 'approve' | 'reject' | 'suspend' | 'reactivate';

export const COMPANY_TABS: Array<{ status: CompanyStatus; label: string }> = [
  { status: 'pending', label: 'Pending' },
  { status: 'approved', label: 'Active' },
  { status: 'suspended', label: 'Suspended' },
  { status: 'rejected', label: 'Rejected' },
];

export const MIN_REASON_LENGTH = 5;
export const MAX_REASON_LENGTH = 300;

/** The companies of one tab, newest first. */
export function companiesInTab(companies: Company[], status: CompanyStatus): Company[] {
  return companies.filter((company) => company.status === status).sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

/** The buttons of a row: what an admin may do with a company in this status. */
export function availableActions(company: Company): CompanyAction[] {
  if (company.status === 'pending') return ['approve', 'reject'];
  if (company.status === 'approved') return ['suspend'];
  if (company.status === 'suspended') return ['reactivate'];
  return [];
}

/** Reject and suspend must come with a reason that the owner can read. */
export function needsReason(action: CompanyAction): boolean {
  return action === 'reject' || action === 'suspend';
}

/** The new status of the company and of its owner (both are always changed together). */
export function statusesAfter(action: CompanyAction): { company: CompanyStatus; user: User['status'] } {
  if (action === 'approve' || action === 'reactivate') return { company: 'approved', user: 'active' };
  if (action === 'reject') return { company: 'rejected', user: 'rejected' };
  return { company: 'suspended', user: 'suspended' };
}

/** The e-mail for the owner: 'account-approved' for a good answer, 'account-rejected' otherwise. */
export function buildDecisionEmail(owner: User, action: CompanyAction, reason: string): EmailRequest {
  const lang = owner.preferences.language;
  if (action === 'approve' || action === 'reactivate') {
    return { to: owner.email, template: 'account-approved', data: { name: owner.displayName, lang } };
  }
  return { to: owner.email, template: 'account-rejected', data: { name: owner.displayName, reason: reason.trim(), lang } };
}

export function buildDecisionNotification(owner: User, company: Company, action: CompanyAction, reason: string): NewAppNotification {
  if (action === 'approve' || action === 'reactivate') {
    return { userId: owner.id, type: 'system', title: 'Your company was approved', body: `${company.name} is active. You can open your seller dashboard.`, link: '/seller', read: false };
  }
  const title = action === 'reject' ? 'Your company was not approved' : 'Your company was suspended';
  return { userId: owner.id, type: 'system', title, body: `${company.name}: ${reason.trim()}`, read: false };
}

export function actionLabel(action: CompanyAction): string {
  const labels: Record<CompanyAction, string> = { approve: 'Approve', reject: 'Reject', suspend: 'Suspend', reactivate: 'Reactivate' };
  return labels[action];
}
