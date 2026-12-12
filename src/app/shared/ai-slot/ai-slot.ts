// OWNER: Wadea (wadea) — the "AI slot": an empty placeholder any page can show where an AI feature belongs.
//
// HOW TO USE (everyone, including juniors):
//   import { AiSlot } from '@shared/ai-slot/ai-slot';
//   <app-ai-slot feature="shopping-assistant" label="Let AI find it for me" />
//
// It only renders a button that opens the AI feature page (/ai/<feature>). The page itself is built by the AI
// feature's owner. You never write prompts, never call a model, never import anything from core/ai.
// Optional: [context]="{ eventId: event.id }" is passed to the AI page as query parameters (simple values only).
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-ai-slot',
  imports: [RouterLink],
  template: `
    <a class="ai-slot" [class.filled]="variant() === 'filled'" [routerLink]="['/ai', feature()]" [queryParams]="params()">
      {{ label() }}
    </a>
  `,
  styles: `
    .ai-slot {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      min-block-size: 2.5rem;
      padding: 0.45rem 1.1rem;
      border: 1px solid currentColor;
      border-radius: var(--radius-pill);
      color: inherit;
      text-decoration: none;
      font-size: var(--fs-sm);
      font-weight: 700;
      transition: background-color var(--speed, 180ms) var(--ease, ease), color var(--speed, 180ms) var(--ease, ease);
    }
    .ai-slot:hover {
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    /* The solid champagne pill (the main AI action next to outlined ones). */
    .ai-slot.filled {
      border-color: var(--c-gold, var(--c-gold));
      background: var(--c-gold, var(--c-gold));
      color: var(--c-on-gold, var(--c-on-gold));
    }
    .ai-slot.filled:hover {
      background: var(--c-gold-hover, #ffd5a9);
    }
  `,
})
export class AiSlot {
  /** Slug of the AI feature, e.g. 'shopping-assistant' (see the list in RULES.md). */
  readonly feature = input.required<string>();
  readonly label = input('Ask AI');
  /** `outline` (default) or `filled` (solid champagne pill). */
  readonly variant = input<'outline' | 'filled'>('outline');
  readonly context = input<Record<string, string | number | boolean>>({});

  protected readonly params = computed(() => this.context());
}
