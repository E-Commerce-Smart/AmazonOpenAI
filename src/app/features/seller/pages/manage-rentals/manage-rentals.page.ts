// Page #43   |   Owner: Sara Alrjoub   |   URL: /seller/rentals
// Accept/reject, track delivery & return, update equipment status.
// Data used: rentals
// YOUR PROMPT: run  npm run task -- 43  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-manage-rentals-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Manage Rentals</h1>
      <p>Accept/reject, track delivery & return, update equipment status.</p>
      <p><i>Placeholder page — owner: Sara Alrjoub.</i></p>
      <!-- AI SLOT: Inside the 'Mark returned' dialog. Keep this tag; the AI owner builds /ai/condition-checker. -->
      <app-ai-slot feature="condition-checker" label="Check condition from a photo" />
    </section>
  `,
})
export class ManageRentalsPage {}
