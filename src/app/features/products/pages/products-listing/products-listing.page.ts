// Page #6   |   Owner: Taimaa   |   URL: /products
// Product grid with filters (category, price, location, sale/rent, rating, date).
// Data used: products, categories, companies
// YOUR PROMPT: run  npm run task -- 6  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-products-listing-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Products Listing</h1>
      <p>Product grid with filters (category, price, location, sale/rent, rating, date).</p>
      <p><i>Placeholder page — owner: Taimaa.</i></p>
      <!-- AI SLOT: A small button next to the search box. Keep this tag; the AI owner builds /ai/visual-search. -->
      <app-ai-slot feature="visual-search" label="Search by photo" />
      <!-- AI SLOT: A banner above the grid. Keep this tag; the AI owner builds /ai/equipment-recommendation. -->
      <app-ai-slot feature="equipment-recommendation" label="Help me choose equipment" />
    </section>
  `,
})
export class ProductsListingPage {}
