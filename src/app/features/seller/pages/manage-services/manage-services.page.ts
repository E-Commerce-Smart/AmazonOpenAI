// Page #45   |   Owner: Sara Alrjoub   |   URL: /seller/services
// CRUD services, packages, dates.
// Data used: services, venues, catering, packages
// YOUR PROMPT: run  npm run task -- 45  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-manage-services-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Manage Services</h1>
      <p>CRUD services, packages, dates.</p>
      <p><i>Placeholder page — owner: Sara Alrjoub.</i></p>
      <!-- AI SLOT: Button on the Packages tab. Keep this tag; the AI owner builds /ai/package-builder. -->
      <app-ai-slot feature="package-builder" label="Build a package with AI" />
    </section>
  `,
})
export class ManageServicesPage {}
