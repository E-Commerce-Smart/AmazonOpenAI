// Page #11   |   Owner: Wadea   |   URL: /rentals/details/:productId
// Dates, qty, days, cost, delivery fee, deposit, terms.
// Data used: products, rentals
// YOUR PROMPT: run  npm run task -- 11  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-rental-details-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Rental Details</h1>
      <p>Dates, qty, days, cost, delivery fee, deposit, terms.</p>
      <p><i>Placeholder page — owner: Wadea.</i></p>
      <!-- AI SLOT: Under the availability message. Keep this tag; the AI owner builds /ai/availability-assistant. -->
      <app-ai-slot feature="availability-assistant" label="Not available? Ask AI for alternatives" />
      <!-- AI SLOT: Next to the cost box. Keep this tag; the AI owner builds /ai/rental-advisor. -->
      <app-ai-slot feature="rental-advisor" label="Buy or rent?" />
    </section>
  `,
})
export class RentalDetailsPage {}
