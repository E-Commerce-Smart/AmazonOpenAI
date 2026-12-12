// Tests of page #68 Reviews & Comments (admin moderation).
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { Comment } from '@data/models/comment.model';
import type { Review } from '@data/models/review.model';
import { CommentsRepository } from '@data/repositories/comments.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { EMPTY_FILTERS, buildRows, filterRows, nextStatus, targetLink } from '../../services/moderation.logic';
import { ModerateFeedbackPage } from './moderate-feedback.page';

function makeReview(changes: Partial<Review> = {}): Review {
  return {
    id: 'r1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    userId: 'u1',
    user: { displayName: 'Sara Ali' },
    targetType: 'product',
    targetId: '12',
    rating: 4,
    body: 'Great chairs, on time.',
    images: [],
    status: 'visible',
    helpfulCount: 0,
    ...changes,
  };
}

function makeComment(changes: Partial<Comment> = {}): Comment {
  return {
    id: 'c1',
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    targetType: 'product',
    targetId: '12',
    userId: 'u2',
    user: { displayName: 'Omar' },
    body: 'Is it available in white?',
    likeCount: 0,
    status: 'visible',
    ...changes,
  };
}

async function createPage(options: { reviews?: Review[]; comments?: Comment[]; failLoad?: boolean; failUpdate?: boolean } = {}) {
  const updateReview = vi.fn().mockReturnValue(options.failUpdate ? throwError(() => new Error('down')) : of({}));
  const updateComment = vi.fn().mockReturnValue(of({}));
  const reviewsList = options.failLoad ? throwError(() => new Error('down')) : of(options.reviews ?? []);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ReviewsRepository, useValue: { list: () => reviewsList, update: updateReview } },
      { provide: CommentsRepository, useValue: { list: () => of(options.comments ?? []), update: updateComment } },
    ],
  });
  const fixture = TestBed.createComponent(ModerateFeedbackPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, updateReview, updateComment, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('moderation logic', () => {
  const rows = buildRows(
    [makeReview({ id: 'old', createdAt: '2026-01-01T00:00:00.000Z' }), makeReview({ id: 'bad', status: 'flagged', createdAt: '2025-01-01T00:00:00.000Z' })],
    [makeComment({ id: 'c1' }), makeComment({ id: 'c2', parentId: 'c1', status: 'hidden', body: 'spam spam' })],
  );

  it('puts flagged rows first, hidden rows last, newest first in between', () => {
    expect(rows.map((row) => row.id)).toEqual(['bad', 'c1', 'old', 'c2']);
  });

  it('tells reviews, comments and replies apart', () => {
    expect(rows.map((row) => row.kind)).toEqual(['review', 'comment', 'review', 'reply']);
    expect(rows.find((row) => row.kind === 'comment')?.rating).toBeNull();
  });

  it('filters by kind, status and text', () => {
    expect(filterRows(rows, { ...EMPTY_FILTERS, kind: 'reply' }).map((row) => row.id)).toEqual(['c2']);
    expect(filterRows(rows, { ...EMPTY_FILTERS, status: 'flagged' }).map((row) => row.id)).toEqual(['bad']);
    expect(filterRows(rows, { ...EMPTY_FILTERS, search: 'SPAM' }).map((row) => row.id)).toEqual(['c2']);
    expect(filterRows(rows, { ...EMPTY_FILTERS, search: 'omar' })).toHaveLength(2);
  });

  it('links to the public page and switches between hidden and visible', () => {
    expect(targetLink(rows[0])).toBe('/products/12');
    expect(targetLink({ ...rows[0], targetType: 'venue', targetId: '4' })).toBe('/venues/4');
    expect(nextStatus(rows[0])).toBe('hidden');
    expect(nextStatus(rows[3])).toBe('visible');
  });
});

describe('ModerateFeedbackPage', () => {
  it('shows reviews and comments with counts', async () => {
    const { text } = await createPage({ reviews: [makeReview({ status: 'flagged' })], comments: [makeComment()] });
    expect(text()).toContain('Great chairs, on time.');
    expect(text()).toContain('Is it available in white?');
    expect(text()).toContain('1 flagged');
    expect(text()).toContain('2 in total');
  });

  it('shows the empty state when there is no feedback', async () => {
    const { text } = await createPage();
    expect(text()).toContain('Nothing to show');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createPage({ failLoad: true });
    expect(text()).toContain('We could not load the reviews and comments.');
  });

  it('hides a review after confirmation and restores a comment', async () => {
    const { page, updateReview, updateComment } = await createPage({ reviews: [makeReview()], comments: [makeComment({ status: 'hidden' })] });
    const review = page.rows().find((row) => row.kind === 'review')!;
    page.hideTarget.set(review);
    await page.confirmHide();
    expect(updateReview).toHaveBeenCalledWith('r1', { status: 'hidden' });
    expect(page.rows().find((row) => row.kind === 'review')?.status).toBe('hidden');

    await page.restore(page.rows().find((row) => row.kind === 'comment')!);
    expect(updateComment).toHaveBeenCalledWith('c1', { status: 'visible' });
    expect(page.actionMessage()).toBe('The comment is visible again.');
  });

  it('keeps the old status and shows an error when saving fails', async () => {
    const { page } = await createPage({ reviews: [makeReview()], failUpdate: true });
    page.hideTarget.set(page.rows()[0]);
    await page.confirmHide();
    expect(page.rows()[0].status).toBe('visible');
    expect(page.actionError()).toBe('We could not save the change. Please try again.');
  });
});
