// Page #38 My Profile — the small pure functions of the page (easy to test).
import type { User } from '@data/models/user.model';

export interface ProfileFormValues {
  displayName: string;
  phone: string;
  avatarUrl: string;
  language: User['preferences']['language'];
}

export interface ActivityCounts {
  orders: number;
  rentals: number;
  bookings: number;
  events: number;
}

/** The fields the profile page is allowed to save. Role, status and companyId are NOT here on purpose. */
export type ProfileChanges = Pick<User, 'displayName' | 'phone' | 'avatarUrl' | 'preferences'>;

/** An empty avatar is allowed; otherwise it must be a web address. */
export const AVATAR_URL_PATTERN = /^https?:\/\/\S+$/;

export function buildProfileChanges(user: User, values: ProfileFormValues): ProfileChanges {
  return {
    displayName: values.displayName.trim(),
    phone: values.phone.trim(),
    avatarUrl: values.avatarUrl.trim(),
    preferences: { ...user.preferences, language: values.language },
  };
}

/** Counts the rows of each list; a list that is missing counts as zero. */
export function countActivity(orders: unknown[] | null, rentals: unknown[] | null, bookings: unknown[] | null, events: unknown[] | null): ActivityCounts {
  return {
    orders: orders?.length ?? 0,
    rentals: rentals?.length ?? 0,
    bookings: bookings?.length ?? 0,
    events: events?.length ?? 0,
  };
}

/** Company and provider users get a link to manage their company profile. */
export function canManageCompany(user: User): boolean {
  return user.role === 'company' || user.role === 'provider';
}
