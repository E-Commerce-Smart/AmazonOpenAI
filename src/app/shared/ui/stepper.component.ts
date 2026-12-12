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
    .steps { display: flex; align-items: center; gap: .75rem; margin: 0 0 var(--space-4); padding: 0; list-style: none; flex-wrap: wrap; }
    li { display: flex; align-items: center; gap: .6rem; position: relative; color: var(--c-muted); font-size: var(--fs-md); font-weight: 700; }
    /* the thin line between two steps */
    li:not(:last-child)::after { content: ''; inline-size: 3.5rem; block-size: 1px; background: var(--c-border); margin-inline-start: .4rem; }
    .mark { display: grid; place-items: center; flex: none; inline-size: 2rem; block-size: 2rem; border-radius: 50%; border: 1.5px solid var(--c-border); background: transparent; color: var(--c-muted); font-size: var(--fs-sm); font-weight: 700; }
    .done .mark { background: var(--c-accent); border-color: var(--c-accent); color: var(--c-on-accent); }
    .current .mark { border-color: var(--c-accent); background: var(--c-accent); color: var(--c-on-accent); }
    .done, .current { color: var(--c-text); }
  `,
})
export class StepperComponent {
  readonly steps = input.required<string[]>();
  /** 1-based number of the current step. */
  readonly current = input.required<number>();
}
