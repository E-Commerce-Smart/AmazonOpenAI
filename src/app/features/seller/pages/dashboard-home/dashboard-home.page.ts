// Page #41   |   Owner: Sara Alrjoub   |   URL: /seller
// Sales, rental revenue, active rentals, top products, revenue by period.
// Data used: orders, rentals, bookings, products
// YOUR PROMPT: run  npm run task -- 41  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-dashboard-home-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Dashboard Home</h1>
      <p>Sales, rental revenue, active rentals, top products, revenue by period.</p>
      <p><i>Placeholder page — owner: Sara Alrjoub.</i></p>
      <!-- AI SLOT: A card at the bottom of the dashboard. Keep this tag; the AI owner builds /ai/pricing-advisor. -->
      <app-ai-slot feature="pricing-advisor" label="Get pricing suggestions" />
      <!-- AI SLOT: A small help button in the page header. Keep this tag; the AI owner builds /ai/seller-assistant. -->
      <app-ai-slot feature="seller-assistant" label="Ask the AI seller assistant" />
    </section>
  `,
})
export class DashboardHomePage {}
