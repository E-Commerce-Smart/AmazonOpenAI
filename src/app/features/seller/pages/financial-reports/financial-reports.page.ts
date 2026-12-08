// Page #49   |   Owner: Sara Alrjoub   |   URL: /seller/reports
// Sales, rental revenue, bookings, performance.
// Data used: orders, rentals, bookings, payments
// YOUR PROMPT: run  npm run task -- 49  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-financial-reports-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Financial Reports</h1>
      <p>Sales, rental revenue, bookings, performance.</p>
      <p><i>Placeholder page — owner: Sara Alrjoub.</i></p>
      <!-- AI SLOT: Button under the cards. Keep this tag; the AI owner builds /ai/seller-assistant. -->
      <app-ai-slot feature="seller-assistant" label="Explain these numbers" />
    </section>
  `,
})
export class FinancialReportsPage {}
