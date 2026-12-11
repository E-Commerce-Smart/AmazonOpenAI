// OWNER: Wadea (wadea) — shared UI kit. A coloured label for any status string.   <app-status-badge [status]="order.status" />
// Green = good, orange = waiting, red = bad/stopped, grey = anything else. Add words to the lists below if needed.
import { Component, computed, input } from '@angular/core';

export type StatusTone = 'good' | 'wait' | 'bad' | 'neutral';

const GOOD = ['active', 'accepted', 'approved', 'paid', 'delivered', 'completed', 'returned', 'confirmed', 'awarded', 'done', 'published', 'new'];
const WAIT = ['pending', 'requested', 'processing', 'shipped', 'planning', 'submitted', 'open', 'draft', 'todo', 'linked', 'invited'];
const BAD = ['rejected', 'cancelled', 'canceled', 'suspended', 'late', 'failed', 'hidden', 'flagged', 'closed', 'lost', 'refunded'];

/** Which colour a status gets (exported so it can be unit-tested and reused). */
export function statusTone(status: string): StatusTone {
  const s = status.trim().toLowerCase();
  return GOOD.includes(s) ? 'good' : WAIT.includes(s) ? 'wait' : BAD.includes(s) ? 'bad' : 'neutral';
}

@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [class]="tone()">@if (icon()) { <span class="icon" aria-hidden="true">{{ icon() }}</span> } @else { <span class="dot"></span> }{{ status() }}</span>`,
  styles: `
    .badge {
      display: inline-flex; align-items: center; gap: .4rem; padding: .3rem .65rem; border-radius: 999px;
      font-size: .75rem; font-weight: 800; text-transform: capitalize;
      animation: pop var(--speed) var(--ease) backwards;
    }
    .icon { font-size: .75rem; font-weight: 800; line-height: 1; }
    .dot { inline-size: .45rem; block-size: .45rem; border-radius: 50%; background: currentColor; }
    /* waiting statuses breathe so they look "in progress" */
    .wait .dot { animation: breathe 1.6s ease-in-out infinite; }
    .good { color: var(--c-success); background: var(--c-success-bg); }
    .wait { color: var(--c-warning); background: var(--c-warning-bg); }
    .bad { color: var(--c-danger); background: var(--c-danger-bg); }
    .neutral { color: var(--c-muted); background: var(--c-surface-2); }
    @keyframes pop { from { opacity: 0; transform: scale(.85); } }
    @keyframes breathe { 50% { opacity: .3; } }
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<string>();
  protected readonly tone = computed(() => statusTone(this.status()));
  /** A check for good, a cross for stopped; waiting and other statuses keep the dot. */
  protected readonly icon = computed(() => (this.tone() === 'good' ? '✓' : this.tone() === 'bad' ? '✕' : ''));
}
