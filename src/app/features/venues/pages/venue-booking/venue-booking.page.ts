// Page #22   |   Owner: Sara Aldoulat   |   URL: /venues/:id/book
// Date, time, attendees, requirements -> request.
// Data used: venues, bookings, events
// YOUR PROMPT: run  npm run task -- 22  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-venue-booking-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Venue Booking</h1>
      <p>Date, time, attendees, requirements -> request.</p>
      <p><i>Placeholder page — owner: Sara Aldoulat.</i></p>
      <!-- AI SLOT: Under the attendees field. Keep this tag; the AI owner builds /ai/layout-optimizer. -->
      <app-ai-slot feature="layout-optimizer" label="Suggest an optimal layout for my guests" />
    </section>
  `,
})
export class VenueBookingPage {}
