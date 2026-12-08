// Page #42   |   Owner: Sara Alrjoub   |   URL: /seller/products
// CRUD products, prices, quantities, photos, offer type.
// Data used: products, categories
// YOUR PROMPT: run  npm run task -- 42  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-manage-products-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Manage Products</h1>
      <p>CRUD products, prices, quantities, photos, offer type.</p>
      <p><i>Placeholder page — owner: Sara Alrjoub.</i></p>
      <!-- AI SLOT: A button at the top of the Add/Edit form. Keep this tag; the AI owner builds /ai/seller-assistant. -->
      <app-ai-slot feature="seller-assistant" label="Fill this form from a photo" />
      <!-- AI SLOT: Under the photos list. Keep this tag; the AI owner builds /ai/image-enhancer. -->
      <app-ai-slot feature="image-enhancer" label="Improve photos" />
    </section>
  `,
})
export class ManageProductsPage {}
