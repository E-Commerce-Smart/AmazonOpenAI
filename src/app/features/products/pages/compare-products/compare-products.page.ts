// Page #8   |   Owner: Taimaa   |   URL: /products/compare
// Side-by-side comparison.
// Data used: products
// YOUR PROMPT: run  npm run task -- 8  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-compare-products-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Compare Products</h1>
      <p>Side-by-side comparison.</p>
      <p><i>Placeholder page — owner: Taimaa.</i></p>
      <!-- AI SLOT: A card under the table. Keep this tag; the AI owner builds /ai/offer-comparison. -->
      <app-ai-slot feature="offer-comparison" label="Which one is the best for me?" />
    </section>
  `,
})
export class CompareProductsPage {}
