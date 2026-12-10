// OWNER: Wadea (wadea) — the bell with the unread count. Put it in a layout for signed-in users only.
// It starts the 30-second check when it appears and stops it when it disappears (for example on log out).
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationService } from './notification.service';

@Component({
  selector: 'app-notification-bell',
  imports: [RouterLink],
  template: `
    <a class="bell" routerLink="/modules/notifications" [attr.aria-label]="label()" title="Notifications">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z" />
        <path d="M10 20a2 2 0 0 0 4 0" />
      </svg>
      @if (notifications.unread() > 0) { <span class="count" aria-hidden="true">{{ notifications.unread() }}</span> }
    </a>
  `,
  // The look follows the header icon buttons: the --shell-* colours come from the layout that holds the bell.
  styles: `
    .bell { position: relative; display: inline-grid; place-items: center; inline-size: 2.6rem; block-size: 2.6rem; border-radius: 50%; color: var(--shell-ink, currentColor); text-decoration: none; transition: background-color 0.18s; }
    .bell:hover { background: var(--shell-hover, rgb(255 255 255 / 0.1)); }
    svg { inline-size: 1.3rem; block-size: 1.3rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
    .count { position: absolute; inset-block-start: 0.1rem; inset-inline-end: 0.05rem; min-inline-size: 1.05rem; padding-inline: 0.28rem; border-radius: 999px; background: var(--shell-accent, var(--c-danger)); color: var(--shell-on-accent, #fff); font-size: 0.68rem; font-weight: 800; line-height: 1.05rem; text-align: center; }
    @media (prefers-reduced-motion: reduce) { .bell { transition: none; } }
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
