// OWNER: Wadea (wadea) — shared UI kit.
// "Nothing here yet" box. Put a button or link inside the tag to give the user a next step.
//   <app-empty-state title="No events yet" message="Create your first event."> <a routerLink="/events/new">Create event</a> </app-empty-state>
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  template: `
    <div class="box">
      <span class="icon" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M4 7l2-3h12l2 3v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7z M4 7h16 M9 12h6" /></svg>
      </span>
      <p class="title">{{ title() }}</p>
      @if (message()) { <p class="msg">{{ message() }}</p> }
      <div class="actions"><ng-content /></div>
    </div>
  `,
  styles: `
    .box { display: grid; justify-items: center; text-align: center; padding: var(--space-5) var(--space-3); border: 1px dashed var(--c-accent-tint); border-radius: var(--radius-lg); background: var(--c-surface); animation: rise var(--speed) var(--ease) backwards; }
    .icon { display: grid; place-items: center; inline-size: 3.4rem; block-size: 3.4rem; margin-block-end: var(--space-3); border-radius: 50%; background: var(--c-accent-soft); color: var(--c-accent); }
    .icon svg { inline-size: 1.6rem; block-size: 1.6rem; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    .title { margin: 0; font-family: var(--font-heading); font-weight: 400; color: var(--c-heading); font-size: 1.4rem; }
    @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
    .msg { margin: var(--space-2) 0 0; max-inline-size: 28rem; color: var(--c-muted); }
    .actions { margin-block-start: var(--space-3); }
    .actions:empty { display: none; }
  `,
})
export class EmptyStateComponent {
  readonly title = input('Nothing here yet');
  readonly message = input('');
}
