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
    /* a short side-to-side shake tells the user something went wrong */
    .box { text-align: center; padding: var(--space-4) var(--space-3); border: 1px solid var(--c-danger); border-radius: var(--radius-lg); background: var(--c-danger-bg); animation: shake .4s var(--ease) backwards; }
    .title { margin: 0; font-weight: 600; color: var(--c-danger); }
    @keyframes shake { 20% { transform: translateX(-6px); } 40% { transform: translateX(5px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(2px); } }
    .msg { margin: var(--space-2) 0 var(--space-3); color: var(--c-muted); }
  `,
})
export class ErrorStateComponent {
  readonly message = input('Please check your connection and try again.');
  readonly retry = output<void>();
}
