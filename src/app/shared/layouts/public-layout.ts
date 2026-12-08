// OWNER: Wadea (wadea) — shell for all public/customer pages (header, footer). Nav items come from nav.generated.ts.
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { NotificationBellComponent } from '@core/notifications';
import { PUBLIC_NAV } from './nav.generated';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationBellComponent],
  template: `
    <header class="top">
      <a class="brand" routerLink="/">Smart Event Platform</a>
      <nav aria-label="Main">
        @for (n of nav; track n.path) { <a [routerLink]="n.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: n.path === '/' }">{{ n.label }}</a> }
      </nav>
      <div class="actions">
        @if (auth.isAuthenticated()) {
          <app-notification-bell />
          <a routerLink="/account/profile">{{ auth.profile()?.displayName ?? 'Account' }}</a>
          <button type="button" (click)="auth.logout()">Log out</button>
        } @else {
          <a routerLink="/auth/login">Log in</a>
          <a class="cta" routerLink="/auth/register">Sign up</a>
        }
      </div>
    </header>
    <main><router-outlet /></main>
    <footer class="foot"><a routerLink="/about">About</a> · <a routerLink="/contact">Contact</a></footer>
  `,
  styles: `
    .top { display: flex; align-items: center; gap: 1.5rem; padding: .75rem 1.5rem; border-bottom: 1px solid var(--c-border); background: var(--c-surface); flex-wrap: wrap; }
    .brand { font-weight: 700; color: var(--c-text); text-decoration: none; }
    nav { display: flex; gap: 1rem; flex: 1; flex-wrap: wrap; }
    nav a, .actions a { color: var(--c-muted); text-decoration: none; } nav a.active { color: var(--c-text); font-weight: 600; }
    .actions { display: flex; gap: .75rem; align-items: center; }
    .cta { background: var(--c-accent); color: #fff !important; padding: .35rem .8rem; border-radius: var(--radius); }
    button { font: inherit; cursor: pointer; }
    main { min-height: 70vh; padding: 0 1rem; } .foot { padding: 1.5rem; text-align: center; color: var(--c-muted); border-top: 1px solid var(--c-border); }
  `,
})
export class PublicLayout {
  protected readonly auth = inject(AuthService);
  protected readonly nav = PUBLIC_NAV;
}
