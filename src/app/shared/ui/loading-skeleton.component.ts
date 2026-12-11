// OWNER: Wadea (wadea) — shared UI kit.
// Grey placeholder lines shown while data loads.   <app-loading-skeleton [lines]="4" />
import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-loading-skeleton',
  template: `
    <div class="box" role="status" aria-live="polite" aria-busy="true">
      <span class="visually-hidden">Loading…</span>
      @for (n of rows(); track n) { <div class="line" [style.inline-size.%]="n % 3 === 0 ? 60 : 100"></div> }
    </div>
  `,
  styles: `
    .box { display: grid; gap: var(--space-2); padding: var(--space-3); }
    /* a light stripe slides over each grey line (shimmer) */
    .line {
      block-size: 1rem; border-radius: var(--radius);
      background: linear-gradient(90deg, var(--c-surface-2) 25%, var(--c-surface) 50%, var(--c-surface-2) 75%);
      background-size: 300% 100%;
      animation: shimmer 1.4s linear infinite;
    }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
    @keyframes shimmer { from { background-position: 100% 0; } to { background-position: 0 0; } }
  `,
})
export class LoadingSkeletonComponent {
  readonly lines = input(3);
  protected readonly rows = computed(() => Array.from({ length: Math.max(1, this.lines()) }, (_, i) => i + 1));
}
