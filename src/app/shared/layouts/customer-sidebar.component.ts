// The customer sidebar: the same look as the seller / provider / admin sidebar (dark panel, gold icon tiles, hover effects).
// The public layout shows it next to every customer page (dashboard, orders, rentals, bookings, events, wishlist, account).
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { NAV_ICONS, SIDEBAR_ACTION_ICONS } from './nav-icons';

interface SidebarLink {
  label: string;
  path: string;
  icon: string[];
}

const HEART_ICON = ['M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'];
const PIN_ICON = ['M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z', 'M12 7.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z'];
const STAR_ICON = ['M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z'];

interface SidebarGroup {
  title: string;
  links: SidebarLink[];
}

const GROUPS: SidebarGroup[] = [
  {
    title: 'My activity',
    links: [
      { label: 'Overview', path: '/dashboard', icon: NAV_ICONS['home'] },
      { label: 'My orders', path: '/shop/orders', icon: NAV_ICONS['orders'] },
      { label: 'My rentals', path: '/rentals', icon: NAV_ICONS['rentals'] },
      { label: 'My bookings', path: '/bookings', icon: NAV_ICONS['bookings'] },
      { label: 'My events', path: '/events', icon: NAV_ICONS['calendar'] },
    ],
  },
  {
    title: 'My account',
    links: [
      { label: 'Wishlist', path: '/products/wishlist', icon: HEART_ICON },
      { label: 'My profile', path: '/account/profile', icon: NAV_ICONS['profile'] },
      { label: 'My addresses', path: '/account/addresses', icon: PIN_ICON },
      { label: 'My reviews', path: '/account/reviews', icon: STAR_ICON },
    ],
  },
];

@Component({
  selector: 'app-customer-sidebar',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <aside class="sidebar" aria-label="My space">
      <div class="profile">
        <span class="avatar" aria-hidden="true">{{ initial() }}</span>
        <div class="who">
          <strong class="workspace-user">{{ name() }}</strong>
          <span class="workspace-name">Customer</span>
        </div>
        <a class="round" routerLink="/modules/notifications" aria-label="Notifications" title="Notifications">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            @for (shape of icons.bell; track shape) { <path [attr.d]="shape" /> }
          </svg>
          @if (unreadCount() > 0) { <span class="dot" aria-hidden="true">{{ unreadCount() }}</span> }
        </a>
        <button class="round logout" type="button" aria-label="Log out" title="Log out" (click)="logout()">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            @for (shape of icons.logout; track shape) { <path [attr.d]="shape" /> }
          </svg>
        </button>
      </div>

      <nav class="nav" aria-label="My space">
        @for (group of groups; track group.title) {
          <p class="group-label">{{ group.title }}</p>
          @for (link of group.links; track link.path) {
            <a class="nav-link" [routerLink]="link.path" routerLinkActive="active" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }">
              <svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
                @for (shape of link.icon; track shape) { <path [attr.d]="shape" /> }
              </svg>
              <span class="nav-label">{{ link.label }}</span>
            </a>
          }
        }
      </nav>

      <a class="plan" routerLink="/events/new">
        <span>
          <strong>Plan an event</strong>
          <small>Start your next celebration</small>
        </span>
        <span class="plan-arrow" aria-hidden="true">→</span>
      </a>
    </aside>
  `,
  styles: `
    :host { display: block; --sb-ink: #faf5ee; --sb-muted: #b79fae; --sb-line: rgb(250 245 238 / .12); --sb-dark: #241b24; --sb-gold: #f4be82; }
    .sidebar { display: flex; flex-direction: column; gap: 1rem; max-block-size: calc(100vh - 8rem); padding: 1rem; border-radius: var(--radius-xl); background: linear-gradient(170deg, #3a2a3a, #241b24); box-shadow: 0 1.5rem 3rem -1rem rgb(36 27 36 / .6); color: var(--sb-ink); }
    .profile { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: .6rem; padding: .75rem; border: 1px solid var(--sb-line); border-radius: var(--radius-lg); background: rgb(255 255 255 / .05); }
    .avatar { display: grid; place-items: center; inline-size: 2.7rem; block-size: 2.7rem; border-radius: 50%; background: var(--sb-gold); color: var(--sb-dark); font: 400 1.3rem var(--font-heading); }
    .who { display: grid; min-inline-size: 0; }
    .workspace-user { overflow: hidden; color: #fff; font-size: var(--fs-md); text-overflow: ellipsis; white-space: nowrap; }
    .workspace-name { color: var(--sb-muted); font-size: var(--fs-xs); white-space: nowrap; }
    .round { position: relative; display: grid; place-items: center; inline-size: 2.2rem; block-size: 2.2rem; border: 1px solid rgb(244 190 130 / .28); border-radius: 50%; background: rgb(244 190 130 / .1); color: var(--sb-gold); cursor: pointer; transition: background-color .25s ease, color .25s ease, transform .25s ease, box-shadow .25s ease; }
    .round svg { inline-size: 1.1rem; block-size: 1.1rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
    .round:hover { background: var(--sb-gold); box-shadow: 0 0 0 4px rgb(244 190 130 / .18); color: var(--sb-dark); transform: scale(1.08); }
    .round.logout:hover { background: #f09a9a; box-shadow: 0 0 0 4px rgb(240 154 154 / .2); color: #3a1618; }
    .dot { position: absolute; inset: -.35rem -.35rem auto auto; min-inline-size: 1.15rem; padding: .05rem .3rem; border-radius: var(--radius-pill); background: #e9576a; color: #fff; font-size: var(--fs-xs); font-weight: 800; line-height: 1.2; text-align: center; }
    .nav { display: grid; flex: 1; align-content: start; gap: .2rem; min-block-size: 0; overflow-y: auto; scrollbar-width: none; }
    .nav::-webkit-scrollbar { display: none; }
    .group-label { margin: .9rem .6rem .35rem; color: #9d8799; font-size: var(--fs-xs); font-weight: 700; letter-spacing: .16em; text-transform: uppercase; }
    .group-label:first-child { margin-block-start: .2rem; }
    .nav-link { position: relative; display: flex; align-items: center; gap: .8rem; min-block-size: clamp(2.2rem, 4.8vh, 2.9rem); padding-inline: .5rem .9rem; border: 1px solid transparent; border-radius: var(--radius-lg); color: rgb(250 245 238 / .82); font: 600 .93rem var(--font); text-decoration: none; transition: background-color .25s ease, border-color .25s ease, color .25s ease, transform .25s ease; }
    .nav-icon { box-sizing: content-box; flex: none; inline-size: 1.2rem; block-size: 1.2rem; padding: .35rem; border-radius: var(--radius); background: rgb(255 255 255 / .07); fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; transition: background-color .25s ease, color .25s ease, transform .25s ease; }
    .nav-link::before { content: ''; position: absolute; inset-block: 24%; inset-inline-start: .2rem; inline-size: 3px; border-radius: var(--radius-pill); background: var(--sb-gold); transform: scaleY(0); transition: transform .25s ease; }
    .nav-link:hover { border-color: rgb(244 190 130 / .18); background: linear-gradient(90deg, rgb(244 190 130 / .14), rgb(244 190 130 / .03)); color: #fff; transform: translateX(3px); }
    .nav-link:hover::before { transform: scaleY(.5); }
    .nav-link:hover .nav-icon { background: var(--sb-gold); color: var(--sb-dark); transform: scale(1.08) rotate(-6deg); }
    .nav-link:active { transform: scale(.98); }
    .nav-link.active { border-color: rgb(244 190 130 / .3); background: linear-gradient(90deg, rgb(244 190 130 / .22), rgb(244 190 130 / .05)); color: #fff; }
    .nav-link.active { box-shadow: inset 0 0 0 1px rgb(244 190 130 / .2); }
    .nav-link.active .nav-icon { background: var(--sb-gold); box-shadow: 0 0 1.1rem rgb(244 190 130 / .55); color: var(--sb-dark); }
    .nav-link.active::before { transform: scaleY(1); }
    .nav-link.active:hover { transform: none; }
    .plan { display: flex; align-items: center; justify-content: space-between; gap: .8rem; padding: .85rem 1rem; border-radius: var(--radius-lg); background: linear-gradient(135deg, #f4be82, #e8a15e); color: var(--sb-dark); text-decoration: none; transition: transform .25s ease, box-shadow .25s ease; }
    .plan strong { display: block; font-size: var(--fs-md); }
    .plan small { font-size: var(--fs-xs); opacity: .75; }
    .plan-arrow { display: grid; place-items: center; inline-size: 2rem; block-size: 2rem; border-radius: 50%; background: var(--sb-dark); color: var(--sb-gold); transition: transform .25s ease; }
    .plan:hover { box-shadow: 0 .6rem 1.4rem rgb(244 190 130 / .3); transform: translateY(-2px); }
    .plan:hover .plan-arrow { transform: translateX(3px); }
    :focus-visible { outline: 2px solid var(--sb-gold); outline-offset: 2px; }
    @media (max-height: 46rem) { .group-label { margin-block-start: .5rem; } .plan small { display: none; } .nav-link { font-size: var(--fs-md); } .nav-icon { padding: .28rem; } }
    @media (max-width: 56rem) { .sidebar { max-block-size: none; } }
    @media (prefers-reduced-motion: reduce) { .nav-link, .nav-icon, .nav-link::before, .round, .plan, .plan-arrow { transition: none; } .nav-link:hover, .nav-link:hover .nav-icon, .round:hover, .plan:hover, .plan:hover .plan-arrow { transform: none; } }
  `,
})
export class CustomerSidebarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** The first name shown under the workspace label. */
  readonly name = input('');

  protected readonly groups = GROUPS;
  protected readonly initial = computed(() => this.name().charAt(0).toUpperCase());
  protected readonly icons = SIDEBAR_ACTION_ICONS;
  protected readonly unreadCount = inject(NotificationService).unread;

  protected async logout(): Promise<void> {
    await this.auth.logout();
    // A dashboard page is private, so after logging out the person goes to the home page.
    await this.router.navigateByUrl('/');
  }
}
