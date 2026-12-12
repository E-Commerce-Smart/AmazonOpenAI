// Small menu shown on the three account pages, so the user can move between them.
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-account-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="tabs" aria-label="My account pages">
      <a routerLink="/account/profile" routerLinkActive="active">My profile</a>
      <a routerLink="/account/addresses" routerLinkActive="active">My addresses</a>
      <a routerLink="/account/reviews" routerLinkActive="active">My reviews</a>
    </nav>
  `,
  styles: `
    /* A pill-shaped switch, like the filter tabs of the design system */
    .tabs {
      display: inline-flex; flex-wrap: wrap; gap: var(--space-1);
      padding: var(--space-1); margin-block-end: var(--space-4);
      border: 1px solid var(--c-border); border-radius: var(--radius-pill); background: var(--c-surface);
    }
    a {
      padding: 0.4rem 1.1rem; border-radius: var(--radius-pill); font-weight: 600; text-decoration: none; color: var(--c-muted);
      transition: background-color var(--speed) var(--ease), color var(--speed) var(--ease);
    }
    a:hover { color: var(--c-text); background: var(--c-accent-soft); }
    a.active { background: var(--c-accent); color: var(--c-on-accent); }
  `,
})
export class AccountTabsComponent {}
