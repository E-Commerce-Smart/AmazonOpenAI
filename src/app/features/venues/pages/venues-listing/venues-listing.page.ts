// Page #20   |   Owner: Sara Aldoulat   |   URL: /venues
// Filters: location, price, capacity, event type, amenities, dates.
// Data used: venues
// YOUR PROMPT: run  npm run task -- 20  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-venues-listing-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Venues Listing</h1>
      <p>Filters: location, price, capacity, event type, amenities, dates.</p>
      <p><i>Placeholder page — owner: Sara Aldoulat.</i></p>
      <!-- AI SLOT: A small link near the capacity filter. Keep this tag; the AI owner builds /ai/layout-optimizer. -->
      <app-ai-slot feature="layout-optimizer" label="Plan my seating layout" />
    </section>
  `,
})
export class VenuesListingPage {}
