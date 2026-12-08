// Page #26   |   Owner: Raghad   |   URL: /events/new
// Name, type, date, location, attendees, budget, description, venue photo.
// Data used: events
// YOUR PROMPT: run  npm run task -- 26  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-create-event-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Create Event</h1>
      <p>Name, type, date, location, attendees, budget, description, venue photo.</p>
      <p><i>Placeholder page — owner: Raghad.</i></p>
      <!-- AI SLOT: A banner at the top of the form. Keep this tag; the AI owner builds /ai/event-designer. -->
      <app-ai-slot feature="event-designer" label="Design my event with AI" />
      <!-- AI SLOT: Next to the budget field. Keep this tag; the AI owner builds /ai/budget-planner. -->
      <app-ai-slot feature="budget-planner" label="Split my budget with AI" />
    </section>
  `,
})
export class CreateEventPage {}
