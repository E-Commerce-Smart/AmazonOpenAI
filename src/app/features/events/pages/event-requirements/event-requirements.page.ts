// Page #29   |   Owner: Raghad   |   URL: /events/:id/requirements
// Needs checklist; search items and link them to the event.
// Data used: eventRequirements, products, services
// YOUR PROMPT: run  npm run task -- 29  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-event-requirements-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Event Requirements</h1>
      <p>Needs checklist; search items and link them to the event.</p>
      <p><i>Placeholder page — owner: Raghad.</i></p>
      <!-- AI SLOT: Button at the top of the list. Keep this tag; the AI owner builds /ai/equipment-recommendation. -->
      <app-ai-slot feature="equipment-recommendation" label="Suggest equipment for this event" />
    </section>
  `,
})
export class EventRequirementsPage {}
