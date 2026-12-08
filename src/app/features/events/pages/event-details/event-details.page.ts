// Page #28   |   Owner: Raghad   |   URL: /events/:id
// Venue, equipment, services, catering, budget, linked orders/bookings.
// Data used: events, rentals, orders, bookings, eventRequirements
// YOUR PROMPT: run  npm run task -- 28  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-event-details-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Event Details</h1>
      <p>Venue, equipment, services, catering, budget, linked orders/bookings.</p>
      <p><i>Placeholder page — owner: Raghad.</i></p>
      <!-- AI SLOT: Button in the Schedule section. Keep this tag; the AI owner builds /ai/schedule-generator. -->
      <app-ai-slot feature="schedule-generator" label="Generate a schedule with AI" />
      <!-- AI SLOT: Card in the Summary section. Keep this tag; the AI owner builds /ai/feasibility-analyzer. -->
      <app-ai-slot feature="feasibility-analyzer" label="Is my plan realistic?" />
      <!-- AI SLOT: Card at the bottom. Keep this tag; the AI owner builds /ai/risk-planner. -->
      <app-ai-slot feature="risk-planner" label="What could go wrong?" />
    </section>
  `,
})
export class EventDetailsPage {}
