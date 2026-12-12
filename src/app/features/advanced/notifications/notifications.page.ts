// Module #28   |   Owner: Wadea   |   URL: /modules/notifications   (signed-in users; the route guard is set)
// The notification centre: list, mark read, mark all read, delete, open the related page.
// Other features send notifications with NotificationService.notify() (see src/app/core/notifications/README.md).
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationService } from '@core/notifications';
import { NOTIFICATION_FILTERS, filterNotifications, safeLink, type NotificationFilter } from '@core/notifications/notifications.logic';
import type { AppNotification } from '@data/models/app-notification.model';
import { ConfirmDialogComponent, DataStateComponent, PaginationComponent, pageSlice } from '@shared/ui';

const PAGE_SIZE = 10;
const LOAD_ERROR = 'We could not load your notifications. Please try again.';
const ACTION_ERROR = 'That did not work. Please try again.';

// One small line-icon per kind of notification (SVG path data, drawn in a 24 x 24 box).
const ICON_PATHS: Record<AppNotification['type'], string> = {
  order: 'M21 8l-9-5-9 5v8l9 5 9-5V8z M3 8l9 5 9-5 M12 13v8',
  rental: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
  booking: 'M7 3v4 M17 3v4 M4 9h16 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  payment: 'M3 6h18v12H3z M3 10h18 M7 15h3',
  quote: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h6 M9 17h6',
  reminder: 'M6 9a6 6 0 1 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8z M10 21h4',
  system: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8h.01 M11 12h1v5h1',
};

@Component({
  selector: 'app-notifications-page',
  imports: [DatePipe, RouterLink, ConfirmDialogComponent, DataStateComponent, PaginationComponent],
  styleUrl: './notifications.page.scss',
  template: `
    <section class="page">
      <header class="head">
        <div>
          <p class="v-eyebrow">Inbox</p>
          <h1 class="v-title">Notifications</h1>
          <p class="v-subtitle">Updates about your orders, rentals, bookings and quotes.</p>
        </div>
        <p class="summary" [class.has-unread]="notifications.unread() > 0">
          <strong>{{ notifications.unread() }}</strong>
          <span>unread</span>
        </p>
      </header>

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="notifications.items().length === 0"
        emptyTitle="No notifications yet"
        emptyMessage="When something changes, you will see it here."
        (retry)="load()"
      >
        <div class="toolbar">
          <div class="filters" role="group" aria-label="Filter notifications">
            @for (option of filters; track option.value) {
              <button type="button" class="v-chip" [class.is-active]="filter() === option.value" [attr.aria-pressed]="filter() === option.value" (click)="setFilter(option.value)">{{ option.label }}</button>
            }
          </div>
          <button type="button" class="mark-all" (click)="markAllRead()" [disabled]="notifications.unread() === 0">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12l5 5L17 7 M12 15l2 2L22 7" /></svg>
            Mark all as read
          </button>
        </div>

        @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

        @if (visibleItems().length === 0) {
          <p class="nothing">You have no unread notifications.</p>
        }
        <ul class="list">
          @for (item of pageItems(); track item.id) {
            <li class="item" [class.unread]="!item.read">
              <span class="icon" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path [attr.d]="iconOf(item.type)" /></svg>
              </span>

              <div class="text">
                <p class="kind">{{ item.type }}@if (!item.read) { <span class="dot" title="Unread"></span> }</p>
                <h2 class="title">{{ item.title }}</h2>
                <p class="body">{{ item.body }}</p>
                <p class="time">{{ item.createdAt | date: 'MMM d, y · h:mm a' }}</p>
              </div>

              <div class="actions">
                @if (linkOf(item); as link) { <a class="v-btn open" [routerLink]="link" (click)="markRead(item)">Open</a> }
                @if (!item.read) { <button type="button" class="quiet" (click)="markRead(item)">Mark as read</button> }
                <button type="button" class="quiet remove" aria-label="Delete notification" title="Delete" (click)="deleteTarget.set(item)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5" /></svg>
                  <span class="v-sr-only">Delete</span>
                </button>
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
  readonly iconOf = (type: AppNotification['type']): string => ICON_PATHS[type] ?? ICON_PATHS.system;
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
