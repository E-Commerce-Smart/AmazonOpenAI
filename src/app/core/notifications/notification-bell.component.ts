// OWNER: Wadea (wadea) — the bell with the unread count. Put it in a layout for signed-in users only.
// It starts the 30-second check when it appears and stops it when it disappears (for example on log out).
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationService } from './notification.service';

@Component({
  selector: 'app-notification-bell',
  imports: [RouterLink],
  template: `
    <a class="bell" routerLink="/modules/notifications" [attr.aria-label]="label()">
      <span aria-hidden="true">🔔</span>
      @if (notifications.unread() > 0) { <span class="count" aria-hidden="true">{{ notifications.unread() }}</span> }
    </a>
  `,
  styles: `
    .bell { position: relative; text-decoration: none; }
    .count { position: absolute; inset-block-start: -0.4rem; inset-inline-end: -0.6rem; min-width: 1.1rem; padding-inline: 0.25rem; border-radius: 999px; background: var(--c-danger); color: #fff; font-size: 0.7rem; text-align: center; }
  `,
})
export class NotificationBellComponent implements OnInit, OnDestroy {
  protected readonly notifications = inject(NotificationService);

  protected label(): string {
    const unread = this.notifications.unread();
    return unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';
  }

  ngOnInit(): void {
    this.notifications.startPolling();
  }

  ngOnDestroy(): void {
    this.notifications.stopPolling();
  }
}
