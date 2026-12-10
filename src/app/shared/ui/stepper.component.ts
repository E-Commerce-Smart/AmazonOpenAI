// OWNER: Wadea (wadea) — shared UI kit. Progress steps of a flow (cart -> details -> payment -> confirm).
//   <app-stepper [steps]="['Cart', 'Details', 'Payment', 'Confirm']" [current]="3" />
// current is 1-based: steps before it show a check, the current one is highlighted. current = steps.length + 1 means "all done".
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-stepper',
  template: `
    <ol class="steps" aria-label="Progress">
      @for (step of steps(); track step; let index = $index) {
        <li [class.done]="index + 1 < current()" [class.current]="index + 1 === current()" [attr.aria-current]="index + 1 === current() ? 'step' : null">
          <span class="mark" aria-hidden="true">{{ index + 1 < current() ? '✓' : index + 1 }}</span>
          <span class="label">{{ step }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    .steps { display: flex; margin: 0 0 var(--space-4); padding: 0; list-style: none; }
    li { flex: 1; display: grid; justify-items: center; gap: var(--space-1); position: relative; color: var(--c-muted); font-size: .85rem; font-weight: 600; }
    /* the line between two circles */
    li:not(:first-child)::before { content: ''; position: absolute; inset-block-start: 1.25rem; inset-inline-end: 50%; inline-size: 100%; block-size: 3px; border-radius: 3px; background: var(--c-border); }
    li.done:not(:first-child)::before, li.current:not(:first-child)::before { background: var(--c-accent); }
    .mark { position: relative; z-index: 1; display: grid; place-items: center; inline-size: 2.5rem; block-size: 2.5rem; border-radius: 50%; border: 2px solid var(--c-border); background: var(--c-surface); font-family: var(--font-heading); }
    .done .mark { background: var(--c-accent); border-color: var(--c-accent); color: var(--c-on-accent); }
    .current .mark { border-color: var(--c-gold); background: var(--c-gold); color: #241b24; box-shadow: 0 0 0 5px var(--c-accent-soft); }
    .done, .current { color: var(--c-text); }
  `,
})
export class StepperComponent {
  readonly steps = input.required<string[]>();
  /** 1-based number of the current step. */
  readonly current = input.required<number>();
}
