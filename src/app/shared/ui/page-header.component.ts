// OWNER: Wadea (wadea) — shared UI kit.
// Page title + optional subtitle; anything you put inside the tag (buttons, links) is shown on the right.
//   <app-page-header title="My Events" subtitle="All your events"> <a routerLink="/events/new">Create</a> </app-page-header>
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  template: `
    <header class="head">
      <div>
        <h1>{{ title() }}</h1>
        @if (subtitle()) { <p class="sub">{{ subtitle() }}</p> }
      </div>
      <div class="actions"><ng-content /></div>
    </header>
  `,
  styles: `
    .head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; margin-block-end: var(--space-4); animation: slide-in var(--speed) var(--ease) backwards; }
    @keyframes slide-in { from { opacity: 0; transform: translateY(-8px); } }
    h1 { margin: 0; font-size: 1.75rem; color: var(--c-heading); }
    .sub { margin: var(--space-1) 0 0; color: var(--c-muted); }
    .actions { display: flex; gap: var(--space-2); align-items: center; }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
