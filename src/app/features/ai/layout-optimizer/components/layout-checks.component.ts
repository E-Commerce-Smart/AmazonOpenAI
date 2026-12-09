// Module #17 AI Venue Layout Optimizer — the list of safety and comfort checks. The status is written in words, so it
// does not depend on colour alone.
import { Component, input } from '@angular/core';
import type { CheckStatus, LayoutCheck } from '../layout-optimizer.logic';

const STATUS_WORDS: Record<CheckStatus, string> = { ok: 'OK', warning: 'Warning', fail: 'Problem' };

@Component({
  selector: 'app-layout-checks',
  template: `
    <ul class="checks">
      @for (check of checks(); track check.id) {
        <li [class]="'check ' + check.status">
          <strong>{{ words[check.status] }}</strong> — {{ check.label }}: {{ check.detail }}
        </li>
      }
    </ul>
  `,
  styles: `
    .checks { list-style: none; padding: 0; margin: 0; }
    .check { padding: var(--space-1) var(--space-2); margin-block-end: var(--space-1); border-inline-start: 4px solid var(--c-success); }
    .check.warning { border-inline-start-color: var(--c-warning, #b7791f); }
    .check.fail { border-inline-start-color: var(--c-danger); }
  `,
})
export class LayoutChecksComponent {
  readonly checks = input.required<LayoutCheck[]>();
  readonly words = STATUS_WORDS;
}
