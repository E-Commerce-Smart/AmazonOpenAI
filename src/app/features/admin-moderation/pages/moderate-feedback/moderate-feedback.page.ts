import { newestFirst } from '@shared/utils/newest-first';
// URL: /admin/moderation
// Admins see every review and comment and hide or restore one. Only the `status` changes: nothing is deleted.
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, firstValueFrom } from 'rxjs';
import { CommentsRepository } from '@data/repositories/comments.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import {
  ConfirmDialogComponent,
  DataStateComponent,
  PageHeaderComponent,
  PaginationComponent,
  StatusBadgeComponent,
  pageSlice,
} from '@shared/ui';
import {
  EMPTY_FILTERS,
  buildRows,
  countByStatus,
  filterRows,
  nextStatus,
  targetLink,
  type FeedbackFilters,
  type FeedbackRow,
} from '../../services/moderation.logic';

const PAGE_SIZE = 10;
const LOAD_ERROR = 'We could not load the reviews and comments. Please try again.';
const ACTION_ERROR = 'We could not save the change. Please try again.';

@Component({
  selector: 'app-moderate-feedback-page',
  imports: [DatePipe, RouterLink, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Reviews & comments" subtitle="Hide feedback that breaks the rules, or restore it. Nothing is deleted." />

      <p class="counts">
        <span>{{ flaggedCount() }} flagged</span> · <span>{{ hiddenCount() }} hidden</span> · <span>{{ rows().length }} in total</span>
      </p>

      <div class="filters">
        <input type="search" aria-label="Search text or author" placeholder="Search text or author" [value]="filters().search" (input)="setSearch($any($event.target).value)" />
        <select aria-label="Filter by kind" [value]="filters().kind" (change)="setKind($any($event.target).value)">
          <option value="">Reviews and comments</option>
          <option value="review">Reviews</option>
          <option value="comment">Comments</option>
          <option value="reply">Replies</option>
        </select>
        <select aria-label="Filter by status" [value]="filters().status" (change)="setStatus($any($event.target).value)">
          <option value="">All statuses</option>
          <option value="flagged">Flagged</option>
          <option value="visible">Visible</option>
          <option value="hidden">Hidden</option>
        </select>
      </div>

      @if (actionMessage()) { <p class="ok" role="status">{{ actionMessage() }}</p> }
      @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="filteredRows().length === 0"
        emptyTitle="Nothing to show"
        emptyMessage="No review or comment matches these filters."
        (retry)="load()"
      >
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Kind</th><th>Author</th><th>About</th><th>Text</th><th>Date</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              @for (row of visibleRows(); track row.kind + row.id) {
                <tr>
                  <td>{{ row.kind }}@if (row.rating !== null) { <span class="rating"> · {{ row.rating }}★</span> }</td>
                  <td>{{ row.authorName }}</td>
                  <td><a [routerLink]="link(row)">{{ row.targetType }}</a></td>
                  <td class="text">{{ row.text }}</td>
                  <td>{{ row.createdAt | date: 'mediumDate' }}</td>
                  <td><app-status-badge [status]="row.status" /></td>
                  <td>
                    @if (row.status === 'hidden') {
                      <button type="button" class="outline" [disabled]="isWorking()" (click)="restore(row)">Restore</button>
                    } @else {
                      <button type="button" class="danger" [disabled]="isWorking()" (click)="hideTarget.set(row)">Hide</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [total]="filteredRows().length" [pageSize]="pageSize" [(page)]="page" />
      </app-data-state>

      <app-confirm-dialog
        [open]="hideTarget() !== null"
        title="Hide this {{ hideTarget()?.kind }}?"
        message="It disappears from the public pages. You can restore it here at any time."
        confirmLabel="Hide"
        (confirmed)="confirmHide()"
        (cancelled)="hideTarget.set(null)"
      />
    </section>
  `,
  styleUrl: '../../../../shared/ui/admin-list-polish.scss',
  styles: `
    .page { max-width: 72rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .counts { color: var(--c-muted); margin-block: 0 var(--space-3); }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: 1rem; background: var(--c-surface); box-shadow: var(--shadow); margin-block-end: var(--space-3); }
    table { inline-size: 100%; border-collapse: collapse; }
    th, td { text-align: start; padding: var(--space-3); border-block-end: 1px solid var(--c-border); vertical-align: top; }
    th { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--c-muted); background: var(--c-accent-soft); }
    tbody tr:last-child td { border-block-end: none; }
    td.text { max-inline-size: 28rem; overflow-wrap: anywhere; }
    .rating { color: var(--c-muted); }
    button { border-radius: 999px; font-weight: 600; padding: 0.45rem 1.1rem; white-space: nowrap; }
    .outline { background: transparent; color: var(--c-accent); border: 1.5px solid var(--c-accent); }
    .danger { background: transparent; color: var(--c-danger); border: 1.5px solid var(--c-danger); }
    .ok { color: var(--c-success); font-weight: 600; }
    .problem { color: var(--c-danger); font-weight: 600; }
    .filters { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-end: var(--space-4); }
    .filters input[type='search'] { flex: 1 1 14rem; border-radius: 999px; padding-inline: 1.1rem; }
    .filters select { border-radius: 999px; padding-inline: 1rem; }
  `,
})
export class ModerateFeedbackPage {
  private readonly reviewsRepository = inject(ReviewsRepository);
  private readonly commentsRepository = inject(CommentsRepository);

  readonly pageSize = PAGE_SIZE;
  readonly rows = signal<FeedbackRow[]>([]);
  readonly filters = signal<FeedbackFilters>(EMPTY_FILTERS);
  readonly page = signal(1);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isWorking = signal(false);
  readonly hideTarget = signal<FeedbackRow | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly filteredRows = computed(() => newestFirst(filterRows(this.rows(), this.filters())));
  readonly visibleRows = computed(() => pageSlice(this.filteredRows(), this.page(), PAGE_SIZE));
  readonly flaggedCount = computed(() => countByStatus(this.rows(), 'flagged'));
  readonly hiddenCount = computed(() => countByStatus(this.rows(), 'hidden'));

  constructor() {
    void this.load();
  }

  link(row: FeedbackRow): string {
    return targetLink(row);
  }

  setSearch(search: string): void {
    this.filters.update((current) => ({ ...current, search }));
    this.page.set(1);
  }

  setKind(kind: string): void {
    this.filters.update((current) => ({ ...current, kind: kind as FeedbackFilters['kind'] }));
    this.page.set(1);
  }

  setStatus(status: string): void {
    this.filters.update((current) => ({ ...current, status: status as FeedbackFilters['status'] }));
    this.page.set(1);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const { reviews, comments } = await firstValueFrom(
        forkJoin({ reviews: this.reviewsRepository.list(), comments: this.commentsRepository.list() }),
      );
      this.rows.set(buildRows(reviews ?? [], comments ?? []));
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async confirmHide(): Promise<void> {
    const row = this.hideTarget();
    this.hideTarget.set(null);
    if (row) await this.changeStatus(row);
  }

  async restore(row: FeedbackRow): Promise<void> {
    await this.changeStatus(row);
  }

  private async changeStatus(row: FeedbackRow): Promise<void> {
    const status = nextStatus(row);
    this.isWorking.set(true);
    this.actionMessage.set(null);
    this.actionError.set(null);
    try {
      if (row.kind === 'review') await firstValueFrom(this.reviewsRepository.update(row.id, { status }));
      else await firstValueFrom(this.commentsRepository.update(row.id, { status }));
      this.rows.update((list) => list.map((item) => (item.kind === row.kind && item.id === row.id ? { ...item, status } : item)));
      this.actionMessage.set(status === 'hidden' ? `The ${row.kind} is hidden.` : `The ${row.kind} is visible again.`);
    } catch {
      this.actionError.set(ACTION_ERROR);
    } finally {
      this.isWorking.set(false);
    }
  }
}
