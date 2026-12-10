// OWNER: Wadea (wadea) — shows an AI answer the same way in every AI feature, with the "check before you rely on it" note.
//
//   <app-ai-result-card title="Suggested equipment" [text]="result.text" [items]="result.suggestedItems"
//                       actionLabel="Add to cart" (itemAction)="addToCart($event)" />
//
// The card only shows things and tells you what was clicked: YOUR feature decides what the button does
// (add to cart, add to requirements...) and always asks the user before saving anything.
import { Component, input, output } from '@angular/core';
import type { AiSuggestedItem } from '../ai.contract';

@Component({
  selector: 'app-ai-result-card',
  template: `
    <section class="card">
      <h3>{{ title() }}</h3>
      @if (text()) { <p>{{ text() }}</p> }
      @if (items().length > 0) {
        <ul>
          @for (item of items(); track item.type + item.id) {
            <li>
              <span><strong>{{ item.type }} #{{ item.id }}</strong> — {{ item.reason }}</span>
              @if (actionLabel()) {
                <button type="button" (click)="itemAction.emit(item)">{{ actionLabel() }}</button>
              }
            </li>
          }
        </ul>
      }
      <p class="note">AI suggestion — please check it before you rely on it.</p>
    </section>
  `,
  styles: `
    .card { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-3); }
    ul { list-style: none; padding: 0; display: grid; gap: var(--space-2); }
    li { display: flex; justify-content: space-between; gap: var(--space-2); align-items: center; }
    .note { color: var(--c-muted); font-size: 0.85em; }
  `,
})
export class AiResultCardComponent {
  readonly title = input('AI suggestion');
  readonly text = input('');
  readonly items = input<AiSuggestedItem[]>([]);
  /** Text of the button on every suggested item. Leave empty for no button. */
  readonly actionLabel = input('');
  readonly itemAction = output<AiSuggestedItem>();
}
