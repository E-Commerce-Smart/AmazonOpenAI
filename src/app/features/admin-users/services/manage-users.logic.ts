// Page #52 Manage Users — the small pure functions of the page (easy to test).
import type { User } from '@data/models/user.model';

export interface UserFilters {
  search: string;
  role: '' | User['role'];
  status: '' | User['status'];
}

export type UserAction = 'suspend' | 'reactivate';

export const MIN_REASON_LENGTH = 5;
export const MAX_REASON_LENGTH = 300;

// Company and provider accounts are managed on the Manage Companies page, so they are not listed here.
const ROLES_ON_COMPANIES_PAGE: User['role'][] = ['company', 'provider'];

/** Search in name and e-mail, filter by role and status, newest accounts first. */
export function filterUsers(users: User[], filters: UserFilters): User[] {
  const words = filters.search.toLowerCase().split(/\s+/).filter((word) => word.length > 0);
  return users
    .filter((user) => !ROLES_ON_COMPANIES_PAGE.includes(user.role))
    .filter((user) => !filters.role || user.role === filters.role)
    .filter((user) => !filters.status || user.status === filters.status)
    .filter((user) => {
      const text = `${user.displayName} ${user.email}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

/**
 * Which button a row gets. An admin can never suspend themselves.
 * Pending and rejected accounts are decided on the approval pages, not here.
 */
export function availableAction(target: User, adminId: string): UserAction | null {
  if (target.status === 'active' && target.id !== adminId) return 'suspend';
  if (target.status === 'suspended') return 'reactivate';
  return null;
}

/** The new status that a button saves. */
export function statusAfter(action: UserAction): User['status'] {
  return action === 'suspend' ? 'suspended' : 'active';
}

/** The user has no field for the reason, so the reason travels in the notification text. */
export function statusMessage(action: UserAction, reason: string): { title: string; body: string } {
  if (action === 'reactivate') {
    return { title: 'Your account is active again', body: 'An administrator reactivated your account.' };
  }
  return { title: 'Your account was suspended', body: `An administrator suspended your account. Reason: ${reason.trim()}` };
}
