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
    <a class="ai-slot" [routerLink]="['/ai', feature()]" [queryParams]="params()">
      <span aria-hidden="true">✨</span> {{ label() }}
    </a>
  `,
  styles: `
    .ai-slot {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.45rem 0.9rem;
      border: 1px dashed currentColor;
      border-radius: 999px;
      text-decoration: none;
      font-size: 0.9rem;
    }
  `,
})
export class AiSlot {
  /** Slug of the AI feature, e.g. 'shopping-assistant' (see the list in RULES.md). */
  readonly feature = input.required<string>();
  readonly label = input('Ask AI');
  readonly context = input<Record<string, string | number | boolean>>({});

  protected readonly params = computed(() => this.context());
}
