// Page #24   |   Owner: Sara Aldoulat   |   URL: /catering/:id
// Menu, price per person, minimum order, packages, dates.
// Data used: catering, reviews
// YOUR PROMPT: run  npm run task -- 24  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-catering-details-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Catering Details</h1>
      <p>Menu, price per person, minimum order, packages, dates.</p>
      <p><i>Placeholder page — owner: Sara Aldoulat.</i></p>
      <!-- AI SLOT: A small link under the menu. Keep this tag; the AI owner builds /ai/sustainability-advisor. -->
      <app-ai-slot feature="sustainability-advisor" label="Make this menu greener" />
    </section>
  `,
})
export class CateringDetailsPage {}
