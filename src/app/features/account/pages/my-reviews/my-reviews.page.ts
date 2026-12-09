// Page #40   |   Owner: Alaa   |   URL: /account/reviews
// Manage my reviews: list, edit rating and text, delete.
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { Review } from '@data/models/review.model';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import {
  ConfirmDialogComponent,
  DataStateComponent,
  FormFieldComponent,
  PageHeaderComponent,
  RatingStarsComponent,
  StatusBadgeComponent,
} from '@shared/ui';
import { AccountTabsComponent } from '../../components/account-tabs.component';
import { MAX_REVIEW_LENGTH, MIN_REVIEW_LENGTH, buildReviewChanges, ownReviews, targetLink } from '../../services/my-reviews.logic';

const LOAD_ERROR = 'We could not load your reviews. Please try again.';
const ACTION_ERROR = 'We could not save the change. Please try again.';

@Component({
  selector: 'app-my-reviews-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    AccountTabsComponent,
    ConfirmDialogComponent,
    DataStateComponent,
    FormFieldComponent,
    PageHeaderComponent,
    RatingStarsComponent,
    StatusBadgeComponent,
  ],
  template: `
    <section class="page">
      <app-account-tabs />
      <app-page-header title="My reviews" subtitle="The reviews you wrote." />

      @if (actionMessage()) { <p class="ok" role="status">{{ actionMessage() }}</p> }
      @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="reviews().length === 0"
        emptyTitle="You have not written a review yet"
        emptyMessage="After you rent or buy something you can review it."
        (retry)="load()"
      >
        @for (review of reviews(); track review.id) {
          <article class="panel">
            @if (editingReview()?.id === review.id) {
              <form [formGroup]="form" (ngSubmit)="save()" novalidate>
                <app-form-field label="Rating (1 to 5)" [control]="form.controls.rating" [required]="true">
                  <input type="number" min="1" max="5" step="1" [formControl]="form.controls.rating" />
                </app-form-field>
                <app-form-field label="Your review" [control]="form.controls.body" [required]="true" hint="At least 10 characters.">
                  <textarea rows="4" [formControl]="form.controls.body"></textarea>
                </app-form-field>
                <div class="buttons">
                  <button type="button" (click)="cancelEdit()">Cancel</button>
                  <button type="submit" class="primary" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save review' }}</button>
                </div>
              </form>
            } @else {
              <header class="top">
                <app-rating-stars [value]="review.rating" />
                <app-status-badge [status]="review.status" />
                <span class="muted">{{ review.createdAt | date: 'mediumDate' }}</span>
              </header>
              <p class="muted">About a {{ review.targetType }} · <a [routerLink]="link(review)">View it</a></p>
              <p>{{ review.body }}</p>
              <div class="buttons">
                <button type="button" (click)="startEdit(review)">Edit</button>
                <button type="button" class="danger" (click)="reviewToDelete.set(review)">Delete</button>
              </div>
            }
          </article>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="reviewToDelete() !== null"
        title="Delete this review?"
        message="This cannot be undone."
        confirmLabel="Delete"
        [danger]="true"
        (confirmed)="confirmDelete()"
        (cancelled)="reviewToDelete.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); padding: var(--space-3); margin-block-end: var(--space-3); }
    .top { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
    .buttons { display: flex; gap: var(--space-2); justify-content: flex-end; }
    .muted { color: var(--c-muted); font-size: 0.9rem; }
    .ok { color: var(--c-success); }
    .problem { color: var(--c-danger); }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
    .danger { color: var(--c-danger); }
  `,
})
export class MyReviewsPage {
  private readonly auth = inject(AuthService);
  private readonly reviewsRepository = inject(ReviewsRepository);

  readonly allReviews = signal<Review[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly editingReview = signal<Review | null>(null);
  readonly reviewToDelete = signal<Review | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly reviews = computed(() => ownReviews(this.allReviews(), this.auth.profile()?.id ?? ''));

  readonly form = new FormGroup({
    rating: new FormControl(5, { nonNullable: true, validators: [Validators.required, quantity(1, 5)] }),
    body: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(MIN_REVIEW_LENGTH), Validators.maxLength(MAX_REVIEW_LENGTH)],
    }),
  });

  constructor() {
    void this.load();
  }

  link(review: Review): string {
    return targetLink(review);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id;
      if (!userId) {
        this.loadError.set('Please log in to see your reviews.');
        return;
      }
      this.allReviews.set((await firstValueFrom(this.reviewsRepository.list({ userId }))) ?? []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  startEdit(review: Review): void {
    this.editingReview.set(review);
    this.form.setValue({ rating: review.rating, body: review.body });
  }

  cancelEdit(): void {
    this.editingReview.set(null);
  }

  async save(): Promise<void> {
    const review = this.editingReview();
    if (!review) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.clearMessages();
    try {
      const updated = await firstValueFrom(this.reviewsRepository.update(review.id, buildReviewChanges(this.form.getRawValue())));
      this.allReviews.update((list) => list.map((item) => (item.id === review.id ? { ...item, ...updated } : item)));
      this.editingReview.set(null);
      this.actionMessage.set('Your review was updated.');
    } catch {
      this.actionError.set(ACTION_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }

  async confirmDelete(): Promise<void> {
    const review = this.reviewToDelete();
    this.reviewToDelete.set(null);
    if (!review) return;

    this.clearMessages();
    try {
      await firstValueFrom(this.reviewsRepository.delete(review.id));
      this.allReviews.update((list) => list.filter((item) => item.id !== review.id));
      this.actionMessage.set('Your review was deleted.');
    } catch {
      this.actionError.set(ACTION_ERROR);
    }
  }

  private clearMessages(): void {
    this.actionMessage.set(null);
    this.actionError.set(null);
  }
}
