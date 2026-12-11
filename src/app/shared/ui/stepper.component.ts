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
    /* dots with the label beside them and a short line between two steps; done = green, current = mauve */
    .steps { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 var(--space-4); padding: 0; list-style: none; }
    li { display: flex; align-items: center; gap: 10px; color: var(--c-muted); font-size: .875rem; font-weight: 700; }
    li:not(:first-child)::before { content: ''; flex: 0 1 60px; inline-size: 60px; min-inline-size: 12px; block-size: 2px; margin-inline-end: 2px; border-radius: 2px; background: var(--c-border); }
    li.done:not(:first-child)::before, li.current:not(:first-child)::before { background: var(--c-success); }
    .mark { display: grid; place-items: center; flex: 0 0 auto; inline-size: 30px; block-size: 30px; border-radius: 50%; border: 2px solid var(--c-border); background: var(--c-surface); font-size: .875rem; }
    .done { color: var(--c-success); }
    .done .mark { background: var(--c-success); border-color: var(--c-success); color: var(--c-on-accent); }
    .current { color: var(--c-heading); }
    .current .mark { background: var(--c-accent); border-color: var(--c-accent); color: var(--c-on-accent); box-shadow: 0 0 0 4px var(--c-accent-soft); }
    /* on a phone only the current step keeps its words */
    @media (max-width: 520px) { li:not(.current) .label { display: none; } li:not(:first-child)::before { inline-size: 24px; } }
  `,
})
export class StepperComponent {
  readonly steps = input.required<string[]>();
  /** 1-based number of the current step. */
  readonly current = input.required<number>();
}
