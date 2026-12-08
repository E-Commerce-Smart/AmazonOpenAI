// Page #16   |   Owner: Sara Aldoulat   |   URL: /services
// Browse services by kind.
// Data used: services, categories
// YOUR PROMPT: run  npm run task -- 16  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-services-listing-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Services Listing</h1>
      <p>Browse services by kind.</p>
      <p><i>Placeholder page — owner: Sara Aldoulat.</i></p>
      <!-- AI SLOT: A banner above the grid. Keep this tag; the AI owner builds /ai/equipment-recommendation. -->
      <app-ai-slot feature="equipment-recommendation" label="Not sure what you need? Ask AI" />
    </section>
  `,
})
export class ServicesListingPage {}
