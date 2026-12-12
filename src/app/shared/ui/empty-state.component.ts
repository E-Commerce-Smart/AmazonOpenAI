// OWNER: Wadea (wadea) — shared UI kit.
// "Nothing here yet" box. Put a button or link inside the tag to give the user a next step.
//   <app-empty-state title="No events yet" message="Create your first event."> <a routerLink="/events/new">Create event</a> </app-empty-state>
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  template: `
    <div class="box">
      <p class="title">{{ title() }}</p>
      @if (message()) { <p class="msg">{{ message() }}</p> }
      <div class="actions"><ng-content /></div>
    </div>
  `,
  styles: `
    .box { text-align: center; padding: var(--space-5) var(--space-3); border: 1px dashed var(--c-accent-tint); border-radius: var(--radius-lg); background: var(--c-surface-2); animation: rise var(--speed) var(--ease) backwards; }
    .title { margin: 0; font-family: var(--font-heading); font-weight: 700; color: var(--c-heading); font-size: var(--fs-lg); }
    @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
    .msg { margin: var(--space-2) 0 0; color: var(--c-muted); }
    .actions { margin-block-start: var(--space-3); }
  `,
})
export class EmptyStateComponent {
  readonly title = input('Nothing here yet');
  readonly message = input('');
}
