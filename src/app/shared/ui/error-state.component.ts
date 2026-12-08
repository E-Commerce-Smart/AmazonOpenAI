// OWNER: Wadea (wadea) — shared UI kit.
// Error box with a "Try again" button.   <app-error-state message="Could not load products" (retry)="load()" />
import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-error-state',
  template: `
    <div class="box" role="alert">
      <p class="title">Something went wrong</p>
      <p class="msg">{{ message() }}</p>
      <button type="button" (click)="retry.emit()">Try again</button>
    </div>
  `,
  styles: `
    .box { text-align: center; padding: var(--space-4) var(--space-3); border: 1px solid var(--c-danger); border-radius: var(--radius); }
    .title { margin: 0; font-weight: 600; color: var(--c-danger); }
    .msg { margin: var(--space-2) 0 var(--space-3); color: var(--c-muted); }
  `,
})
export class ErrorStateComponent {
  readonly message = input('Please check your connection and try again.');
  readonly retry = output<void>();
}
