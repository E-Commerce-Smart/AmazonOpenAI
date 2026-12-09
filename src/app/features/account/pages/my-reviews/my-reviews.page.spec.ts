// Tests of page #40 My Reviews.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import type { Review } from '@data/models/review.model';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { buildReviewChanges, ownReviews, targetLink } from '../../services/my-reviews.logic';
import { MyReviewsPage } from './my-reviews.page';

function makeReview(changes: Partial<Review> = {}): Review {
  return {
    id: 'r1',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    userId: 'u1',
    user: { displayName: 'Sara' },
    targetType: 'product',
    targetId: 'p1',
    rating: 4,
    body: 'Very good chairs, arrived on time.',
    images: [],
    status: 'visible',
    helpfulCount: 0,
    ...changes,
  };
}

async function createPage(options: { reviews?: Review[]; listResult?: unknown; updateResult?: unknown } = {}) {
  const update = vi.fn().mockImplementation((id, changes) => options.updateResult ?? of({ id, ...changes }));
  const remove = vi.fn().mockReturnValue(of(undefined));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: ReviewsRepository, useValue: { list: () => options.listResult ?? of(options.reviews ?? []), update, delete: remove } },
    ],
  });
  const fixture = TestBed.createComponent(MyReviewsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, update, remove, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('my-reviews logic', () => {
  it('keeps only the reviews of the user, newest first', () => {
    const list = [
      makeReview({ id: 'old', createdAt: '2026-01-01T00:00:00.000Z' }),
      makeReview({ id: 'other', userId: 'u2' }),
      makeReview({ id: 'new', createdAt: '2026-04-01T00:00:00.000Z' }),
    ];
    expect(ownReviews(list, 'u1').map((review) => review.id)).toEqual(['new', 'old']);
  });

  it('changes only the rating and the text', () => {
    expect(buildReviewChanges({ rating: 3, body: '  Fine product.  ' })).toEqual({ rating: 3, body: 'Fine product.' });
  });

  it('links to the page of the reviewed thing', () => {
    expect(targetLink(makeReview({ targetType: 'venue', targetId: 'v9' }))).toBe('/venues/v9');
    expect(targetLink(makeReview())).toBe('/products/p1');
  });
});

describe('MyReviewsPage', () => {
  it('lists my reviews and hides the reviews of other users', async () => {
    const { text } = await createPage({ reviews: [makeReview(), makeReview({ id: 'x', userId: 'u2', body: 'Secret other review text' })] });
    expect(text()).toContain('Very good chairs');
    expect(text()).not.toContain('Secret other review');
  });

  it('shows the empty state', async () => {
    const { text } = await createPage({ reviews: [] });
    expect(text()).toContain('You have not written a review yet');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createPage({ listResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load your reviews.');
  });

  it('edits the rating and the text', async () => {
    const { page, update } = await createPage({ reviews: [makeReview()] });
    page.startEdit(makeReview());
    page.form.setValue({ rating: 2, body: 'Changed my mind about it.' });
    await page.save();
    expect(update).toHaveBeenCalledWith('r1', { rating: 2, body: 'Changed my mind about it.' });
    expect(page.reviews()[0].rating).toBe(2);
    expect(page.editingReview()).toBeNull();
  });

  it('does not save a short text or a rating outside 1 to 5', async () => {
    const { page, update } = await createPage({ reviews: [makeReview()] });
    page.startEdit(makeReview());
    page.form.setValue({ rating: 9, body: 'short' });
    await page.save();
    expect(update).not.toHaveBeenCalled();
    expect(page.form.controls.rating.invalid).toBe(true);
    expect(page.form.controls.body.invalid).toBe(true);
  });

  it('deletes only after the confirmation', async () => {
    const { page, remove } = await createPage({ reviews: [makeReview()] });
    page.reviewToDelete.set(makeReview());
    expect(remove).not.toHaveBeenCalled();
    await page.confirmDelete();
    expect(remove).toHaveBeenCalledWith('r1');
    expect(page.reviews()).toHaveLength(0);
  });

  it('shows an error when saving fails', async () => {
    const { page, fixture, text } = await createPage({ reviews: [makeReview()], updateResult: throwError(() => new Error('offline')) });
    page.startEdit(makeReview());
    await page.save();
    fixture.detectChanges();
    expect(text()).toContain('We could not save the change.');
  });
});
