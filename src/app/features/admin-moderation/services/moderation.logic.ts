// Owner: Wadea — plain functions for page #68 (Reviews & Comments): one list built from reviews and comments,
// its filters, its order, and the link to the thing each row is about. No Angular here, so it is easy to test.
import type { Comment } from '@data/models/comment.model';
import type { Review } from '@data/models/review.model';

export type FeedbackKind = 'review' | 'comment' | 'reply';
export type FeedbackStatus = Review['status'];
export type FeedbackTarget = Review['targetType'];

/** One row of the moderation table: a review or a comment, in the same shape. */
export interface FeedbackRow {
  id: string;
  kind: FeedbackKind;
  authorName: string;
  targetType: FeedbackTarget;
  targetId: string;
  text: string;
  rating: number | null; // only reviews have a rating
  status: FeedbackStatus;
  createdAt: string;
}

export interface FeedbackFilters {
  search: string;
  kind: FeedbackKind | '';
  status: FeedbackStatus | '';
}

export const EMPTY_FILTERS: FeedbackFilters = { search: '', kind: '', status: '' };

// Flagged rows need an admin first, then visible ones, hidden ones last.
const STATUS_ORDER: Record<FeedbackStatus, number> = { flagged: 0, visible: 1, hidden: 2 };

// Where the public page of each kind of target lives.
const TARGET_PAGE: Record<FeedbackTarget, string> = {
  product: '/products',
  service: '/services',
  venue: '/venues',
  catering: '/catering',
  company: '/companies',
};

export function reviewToRow(review: Review): FeedbackRow {
  const title = review.title ? `${review.title} — ` : '';
  return {
    id: review.id,
    kind: 'review',
    authorName: review.user?.displayName ?? 'Unknown user',
    targetType: review.targetType,
    targetId: review.targetId,
    text: title + review.body,
    rating: review.rating,
    status: review.status ?? 'visible',
    createdAt: review.createdAt,
  };
}

export function commentToRow(comment: Comment): FeedbackRow {
  return {
    id: comment.id,
    kind: comment.parentId ? 'reply' : 'comment',
    authorName: comment.user?.displayName ?? 'Unknown user',
    targetType: comment.targetType,
    targetId: comment.targetId,
    text: comment.body,
    rating: null,
    status: comment.status ?? 'visible',
    createdAt: comment.createdAt,
  };
}

/** Reviews and comments together: flagged first, then the newest first. */
export function buildRows(reviews: Review[], comments: Comment[]): FeedbackRow[] {
  const rows = [...reviews.map(reviewToRow), ...comments.map(commentToRow)];
  return rows.sort((first, second) => {
    const byStatus = STATUS_ORDER[first.status] - STATUS_ORDER[second.status];
    if (byStatus !== 0) return byStatus;
    return (second.createdAt ?? '').localeCompare(first.createdAt ?? '');
  });
}

export function filterRows(rows: FeedbackRow[], filters: FeedbackFilters): FeedbackRow[] {
  const search = filters.search.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.kind && row.kind !== filters.kind) return false;
    if (filters.status && row.status !== filters.status) return false;
    if (!search) return true;
    return row.text.toLowerCase().includes(search) || row.authorName.toLowerCase().includes(search);
  });
}

export function targetLink(row: FeedbackRow): string {
  return `${TARGET_PAGE[row.targetType]}/${row.targetId}`;
}

/** Hide a visible or flagged row; restore a hidden one. */
export function nextStatus(row: FeedbackRow): FeedbackStatus {
  return row.status === 'hidden' ? 'visible' : 'hidden';
}

export function countByStatus(rows: FeedbackRow[], status: FeedbackStatus): number {
  return rows.filter((row) => row.status === status).length;
}
