// Page #21   |   Owner: Sara Aldoulat   |   URL: /venues/:id
// Photos, capacity, prices, amenities, dates, terms.
// Data used: venues, reviews
// YOUR PROMPT: run  npm run task -- 21  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-venue-details-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Venue Details</h1>
      <p>Photos, capacity, prices, amenities, dates, terms.</p>
      <p><i>Placeholder page — owner: Sara Aldoulat.</i></p>
      <!-- AI SLOT: Next to the capacity block. Keep this tag; the AI owner builds /ai/layout-optimizer. -->
      <app-ai-slot feature="layout-optimizer" label="Find the best layout for this venue" />
    </section>
  `,
})
export class VenueDetailsPage {}
