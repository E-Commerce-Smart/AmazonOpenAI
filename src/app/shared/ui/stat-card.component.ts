// A number card for dashboards and reports:  <app-stat-card label="Revenue" value="JOD 18,420" change="+12.4%" tone="good" />
// `change` is the small coloured label on the right (a percentage, "5 due soon"...). `tone` picks its colour.
import { Component, input } from '@angular/core';

export type StatTone = 'good' | 'wait' | 'bad' | 'neutral';

@Component({
  selector: 'app-stat-card',
  template: `
    <article class="stat">
      <div class="top">
        <span class="label">{{ label() }}</span>
        @if (change()) { <span class="change" [class]="tone()">{{ change() }}</span> }
      </div>
      <p class="value">{{ value() }}</p>
      <ng-content />
    </article>
  `,
  styles: `
    .stat { padding: var(--space-3) 1.4rem 1.2rem; background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius-lg); }
    .top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
    .label { color: var(--c-muted); font-size: var(--fs-sm); font-weight: 700; }
    .value { margin: var(--space-2) 0 0; color: var(--c-heading); font-family: var(--font-heading); font-size: var(--fs-2xl); line-height: 1.15; }
    .change { padding: .15rem .6rem; border-radius: var(--radius-pill); font-size: var(--fs-xs); font-weight: 800; }
    .good { color: var(--c-success); background: var(--c-success-soft); }
    .wait { color: var(--c-warning); background: var(--c-warning-soft); }
    .bad { color: var(--c-danger); background: var(--c-danger-soft); }
    .neutral { color: var(--c-accent); background: var(--c-accent-soft); }
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  /** The small label on the right of the title. Leave empty to hide it. */
  readonly change = input('');
  readonly tone = input<StatTone>('neutral');
}
