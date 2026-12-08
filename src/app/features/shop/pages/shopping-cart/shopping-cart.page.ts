// Page #30   |   Owner: Wadea   |   URL: /shop/cart
// Items, quantities, totals, rental duration lines.
// Data used: carts, products
// YOUR PROMPT: run  npm run task -- 30  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-shopping-cart-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Shopping Cart</h1>
      <p>Items, quantities, totals, rental duration lines.</p>
      <p><i>Placeholder page — owner: Wadea.</i></p>
      <!-- AI SLOT: A card under the cart lines. Keep this tag; the AI owner builds /ai/shopping-assistant. -->
      <app-ai-slot feature="shopping-assistant" label="Anything missing for your event?" />
    </section>
  `,
})
export class ShoppingCartPage {}
