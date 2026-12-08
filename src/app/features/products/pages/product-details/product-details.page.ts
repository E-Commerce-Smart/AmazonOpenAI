// Page #7   |   Owner: Taimaa   |   URL: /products/:id
// Gallery, price, rental calculator + availability, reviews, social comments, similar products.
// Data used: products, reviews, comments, reactions, favorites, rentals
// YOUR PROMPT: run  npm run task -- 7  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-product-details-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Product Details</h1>
      <p>Gallery, price, rental calculator + availability, reviews, social comments, similar products.</p>
      <p><i>Placeholder page — owner: Taimaa.</i></p>
      <!-- AI SLOT: Under the price block. Keep this tag; the AI owner builds /ai/rental-advisor. -->
      <app-ai-slot feature="rental-advisor" label="Should I buy or rent?" />
    </section>
  `,
})
export class ProductDetailsPage {}
