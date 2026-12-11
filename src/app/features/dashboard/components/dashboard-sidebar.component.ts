// The customer sidebar: the same look as the seller / provider / admin sidebar (dark panel, gold icon tiles, hover effects).
import { Component, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { NAV_ICONS, SIDEBAR_ACTION_ICONS } from '@shared/layouts/nav-icons';
import { VeloraLogoComponent } from '@shared/ui/velora-logo.component';

interface SidebarLink {
  label: string;
  path: string;
  icon: string[];
}

const HEART_ICON = ['M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'];
const PIN_ICON = ['M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z', 'M12 7.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z'];
const STAR_ICON = ['M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z'];

const LINKS: SidebarLink[] = [
  { label: 'Overview', path: '/dashboard', icon: NAV_ICONS['home'] },
  { label: 'My orders', path: '/shop/orders', icon: NAV_ICONS['orders'] },
  { label: 'My rentals', path: '/rentals', icon: NAV_ICONS['rentals'] },
  { label: 'My bookings', path: '/bookings', icon: NAV_ICONS['bookings'] },
  { label: 'My events', path: '/events', icon: NAV_ICONS['calendar'] },
  { label: 'Wishlist', path: '/products/wishlist', icon: HEART_ICON },
  { label: 'My profile', path: '/account/profile', icon: NAV_ICONS['profile'] },
  { label: 'My addresses', path: '/account/addresses', icon: PIN_ICON },
  { label: 'My reviews', path: '/account/reviews', icon: STAR_ICON },
];

@Component({
  selector: 'app-dashboard-sidebar',
  imports: [RouterLink, RouterLinkActive, VeloraLogoComponent],
  template: `
    <aside class="sidebar" aria-label="My space">
      <a class="brand" routerLink="/" aria-label="VELORA home">
        <app-velora-logo variant="stacked" tone="dark" size="sidebar" [decorative]="true" />
      </a>

      <div class="workspace">
        <span class="workspace-name">Customer workspace</span>
        <span class="workspace-user">{{ name() }}</span>
      </div>

      <nav class="nav" aria-label="My space">
        @for (link of links; track link.path) {
          <a class="nav-link" [routerLink]="link.path" routerLinkActive="active" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }">
            <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
              @for (shape of link.icon; track shape) { <path [attr.d]="shape" /> }
            </svg>
            <span class="nav-label">{{ link.label }}</span>
          </a>
        }
      </nav>

      <div class="utility">
        <a class="nav-link" routerLink="/modules/notifications" routerLinkActive="active">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
            @for (shape of icons.bell; track shape) { <path [attr.d]="shape" /> }
          </svg>
          <span class="nav-label">Notifications</span>
          @if (unreadCount() > 0) { <span class="nav-badge" aria-hidden="true">{{ unreadCount() }}</span> }
        </a>
        <button class="nav-link" type="button" (click)="logout()">
          <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
            @for (shape of icons.logout; track shape) { <path [attr.d]="shape" /> }
          </svg>
          <span class="nav-label">Log out</span>
        </button>
      </div>
    </aside>
  `,
  styles: `
    :host { display: block; --sb-ink: #faf5ee; --sb-muted: #b79fae; --sb-line: rgb(250 245 238 / .14); --sb-dark: #241b24; --sb-gold: #f4be82; }
    .sidebar { display: flex; flex-direction: column; max-block-size: calc(100vh - 8.5rem); padding: .9rem .8rem; border-radius: 1.75rem; background: linear-gradient(180deg, #2e222e, #241b24); box-shadow: 0 1.2rem 2.5rem rgb(36 27 36 / .3); color: var(--sb-ink); }
    .brand { display: flex; justify-content: center; margin-block: .2rem .7rem; padding-block-end: .8rem; border-block-end: 1px solid var(--sb-line); }
    .brand app-velora-logo { --mono-h: clamp(2.6rem, 8vh, 4.2rem); --word-h: clamp(1.3rem, 3.6vh, 1.9rem); }
    .workspace { display: grid; gap: .15rem; margin: 0 .4rem .6rem; }
    .workspace-name { color: var(--sb-gold); font-size: .72rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
    .workspace-user { overflow: hidden; color: var(--sb-muted); font-size: .85rem; text-overflow: ellipsis; white-space: nowrap; }
    .nav { display: grid; flex: 1; align-content: start; gap: .15rem; min-block-size: 0; overflow-y: auto; scrollbar-width: none; }
    .nav::-webkit-scrollbar { display: none; }
    .utility { display: grid; gap: .15rem; margin-block-start: .4rem; padding-block-start: .5rem; border-block-start: 1px solid var(--sb-line); }
    .nav-link { position: relative; display: flex; align-items: center; gap: .75rem; inline-size: 100%; min-block-size: clamp(2rem, 4.6vh, 2.8rem); padding-inline: .55rem .9rem; border: 1px solid transparent; border-radius: .95rem; background: transparent; color: rgb(250 245 238 / .82); font: 600 .93rem var(--font); text-align: start; text-decoration: none; cursor: pointer; transition: background-color .25s ease, border-color .25s ease, color .25s ease, transform .25s ease; }
    .nav-icon { box-sizing: content-box; flex: none; inline-size: 1.3rem; block-size: 1.3rem; padding: .35rem; border-radius: .7rem; background: rgb(255 255 255 / .07); fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; transition: background-color .25s ease, color .25s ease, transform .25s ease; }
    .nav-link::before { content: ''; position: absolute; inset-block: 24%; inset-inline-start: .2rem; inline-size: 3px; border-radius: 999px; background: var(--sb-gold); transform: scaleY(0); transition: transform .25s ease; }
    .nav-link:hover { border-color: rgb(244 190 130 / .18); background: linear-gradient(90deg, rgb(244 190 130 / .14), rgb(244 190 130 / .03)); color: #fff; transform: translateX(3px); }
    .nav-link:hover::before { transform: scaleY(.5); }
    .nav-link:hover .nav-icon { background: var(--sb-gold); color: var(--sb-dark); transform: scale(1.08) rotate(-6deg); }
    .nav-link:active { transform: scale(.98); }
    button.nav-link:hover { border-color: rgb(255 130 130 / .3); background: linear-gradient(90deg, rgb(255 110 110 / .16), rgb(255 110 110 / .03)); }
    button.nav-link:hover .nav-icon { background: #f09a9a; color: #3a1618; }
    .nav-link.active { border-color: rgb(244 190 130 / .3); background: linear-gradient(90deg, rgb(244 190 130 / .22), rgb(244 190 130 / .05)); color: #fff; }
    .nav-link.active .nav-icon { background: var(--sb-gold); color: var(--sb-dark); }
    .nav-link.active::before { transform: scaleY(1); }
    .nav-link.active:hover { transform: none; }
    .nav-label { min-inline-size: 0; line-height: 1.25; }
    .nav-badge { margin-inline-start: auto; min-inline-size: 1.3rem; padding: .05rem .4rem; border-radius: 999px; background: var(--sb-gold); color: var(--sb-dark); font-size: .72rem; font-weight: 800; line-height: 1.3; text-align: center; }
    :focus-visible { outline: 2px solid var(--sb-gold); outline-offset: 2px; }
    @media (max-height: 44rem) { .nav-link { font-size: .88rem; } .nav-icon { padding: .25rem; } .workspace-user { display: none; } }
    @media (max-width: 56rem) { .sidebar { max-block-size: none; } }
    @media (prefers-reduced-motion: reduce) { .nav-link, .nav-icon, .nav-link::before { transition: none; } .nav-link:hover, .nav-link:hover .nav-icon { transform: none; } }
  `,
})
export class DashboardSidebarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** The first name shown under the workspace label. */
  readonly name = input('');

  protected readonly links = LINKS;
  protected readonly icons = SIDEBAR_ACTION_ICONS;
  protected readonly unreadCount = inject(NotificationService).unread;

  protected async logout(): Promise<void> {
    await this.auth.logout();
    // A dashboard page is private, so after logging out the person goes to the home page.
    await this.router.navigateByUrl('/');
  }
}
