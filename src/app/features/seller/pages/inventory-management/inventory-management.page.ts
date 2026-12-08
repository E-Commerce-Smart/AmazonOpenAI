// Page #44   |   Owner: Sara Alrjoub   |   URL: /seller/inventory
// Available / sold / rented quantities; stop over-selling.
// Data used: products, inventoryItems, rentals
// YOUR PROMPT: run  npm run task -- 44  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-inventory-management-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Inventory Management</h1>
      <p>Available / sold / rented quantities; stop over-selling.</p>
      <p><i>Placeholder page — owner: Sara Alrjoub.</i></p>
      <!-- AI SLOT: Button on each inventory item row. Keep this tag; the AI owner builds /ai/condition-checker. -->
      <app-ai-slot feature="condition-checker" label="Check an item's condition" />
    </section>
  `,
})
export class InventoryManagementPage {}
