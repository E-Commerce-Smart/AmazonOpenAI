// Module #28   |   Owner: Wadea   |   URL: /modules/notifications   (signed-in users; the route guard is set)
// The notification centre: list, mark read, mark all read, delete, open the related page.
// Other features send notifications with NotificationService.notify() (see src/app/core/notifications/README.md).
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationService } from '@core/notifications';
import { NOTIFICATION_FILTERS, filterNotifications, safeLink, type NotificationFilter } from '@core/notifications/notifications.logic';
import type { AppNotification } from '@data/models/app-notification.model';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';

const PAGE_SIZE = 10;
const LOAD_ERROR = 'We could not load your notifications. Please try again.';
const ACTION_ERROR = 'That did not work. Please try again.';

@Component({
  selector: 'app-notifications-page',
  imports: [DatePipe, RouterLink, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Notifications" subtitle="Updates about your orders, rentals, bookings and quotes." />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="notifications.items().length === 0"
        emptyTitle="No notifications yet"
        emptyMessage="When something changes, you will see it here."
        (retry)="load()"
      >
        <div class="toolbar">
          <div role="group" aria-label="Filter notifications">
            @for (option of filters; track option.value) {
              <button type="button" [class.active]="filter() === option.value" [attr.aria-pressed]="filter() === option.value" (click)="setFilter(option.value)">{{ option.label }}</button>
            }
          </div>
          <button type="button" (click)="markAllRead()" [disabled]="notifications.unread() === 0">Mark all as read</button>
        </div>

        @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

        @if (visibleItems().length === 0) {
          <p>You have no unread notifications.</p>
        }
        <ul>
          @for (item of pageItems(); track item.id) {
            <li [class.unread]="!item.read">
              <div class="text">
                <p class="title"><app-status-badge [status]="item.type" /> {{ item.title }}</p>
                <p>{{ item.body }}</p>
                <p class="small">{{ item.createdAt | date: 'medium' }}</p>
              </div>
              <div class="actions">
                @if (linkOf(item); as link) { <a [routerLink]="link" (click)="markRead(item)">Open</a> }
                @if (!item.read) { <button type="button" (click)="markRead(item)">Mark as read</button> }
                <button type="button" (click)="deleteTarget.set(item)">Delete</button>
              </div>
            </li>
          }
        </ul>
        <app-pagination [total]="visibleItems().length" [pageSize]="pageSize" [(page)]="page" />
      </app-data-state>

      <app-confirm-dialog
        [open]="!!deleteTarget()"
        title="Delete this notification?"
        message="It will be removed from your list."
        confirmLabel="Delete"
        cancelLabel="Keep it"
        [danger]="true"
        (confirmed)="deleteNotification()"
        (cancelled)="deleteTarget.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .toolbar { display: flex; justify-content: space-between; gap: var(--space-2); flex-wrap: wrap; margin-block-end: var(--space-3); }
    .toolbar .active { font-weight: 700; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
    li { display: flex; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-2) var(--space-3); }
    li.unread { border-inline-start: 4px solid var(--c-accent); }
    p { margin: 0 0 var(--space-1); }
    .title { font-weight: 600; }
    .small { color: var(--c-muted); font-size: var(--fs-sm); }
    .actions { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
    .problem { color: var(--c-danger); }
  `,
})
export class NotificationsPage {
  protected readonly notifications = inject(NotificationService);

  readonly filters = NOTIFICATION_FILTERS;
  readonly pageSize = PAGE_SIZE;

  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly actionError = signal('');
  readonly filter = signal<NotificationFilter>('all');
  readonly page = signal(1);
  readonly deleteTarget = signal<AppNotification | null>(null);

  readonly visibleItems = computed(() => filterNotifications(this.notifications.items(), this.filter()));
  readonly pageItems = computed(() => pageSlice(this.visibleItems(), this.page(), PAGE_SIZE));

  // The template calls this plain function directly.
  readonly linkOf = (item: AppNotification): string | null => safeLink(item.link);

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.notifications.refresh();
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  setFilter(filter: NotificationFilter): void {
    this.filter.set(filter);
    this.page.set(1);
  }

  async markRead(item: AppNotification): Promise<void> {
    await this.runAction(() => this.notifications.markRead(item.id));
  }

  async markAllRead(): Promise<void> {
    await this.runAction(() => this.notifications.markAllRead());
  }

  async deleteNotification(): Promise<void> {
    const target = this.deleteTarget();
    this.deleteTarget.set(null);
    if (!target) return;
    await this.runAction(() => this.notifications.remove(target.id));
  }

  private async runAction(action: () => Promise<void>): Promise<void> {
    this.actionError.set('');
    try {
      await action();
    } catch {
      this.actionError.set(ACTION_ERROR);
    }
  }
}
