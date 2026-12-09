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
    .tabs { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-end: var(--space-3); }
    a { padding: var(--space-1) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); }
    a.active { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class AccountTabsComponent {}
