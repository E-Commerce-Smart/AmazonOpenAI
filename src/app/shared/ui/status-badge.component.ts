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
  template: `<span class="badge" [class]="tone()"><span class="dot"></span>{{ status() }}</span>`,
  styles: `
    .badge {
      display: inline-flex; align-items: center; gap: .4rem; padding: .1rem .65rem; border-radius: 999px;
      font-size: .8rem; text-transform: capitalize; border: 1px solid currentColor;
      background: color-mix(in srgb, currentColor 10%, transparent);
      animation: pop var(--speed) var(--ease) backwards;
    }
    .dot { inline-size: .45rem; block-size: .45rem; border-radius: 50%; background: currentColor; }
    /* waiting statuses breathe so they look "in progress" */
    .wait .dot { animation: breathe 1.6s ease-in-out infinite; }
    .good { color: var(--c-success); }
    .wait { color: var(--c-warning); }
    .bad { color: var(--c-danger); }
    .neutral { color: var(--c-muted); }
    @keyframes pop { from { opacity: 0; transform: scale(.85); } }
    @keyframes breathe { 50% { opacity: .3; } }
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<string>();
  protected readonly tone = computed(() => statusTone(this.status()));
}
