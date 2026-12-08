// Page #10   |   Owner: Taimaa   |   URL: /products/search
// Cross-collection search with filters and sorting.
// Data used: products, services, companies, venues, catering
// YOUR PROMPT: run  npm run task -- 10  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-advanced-search-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Advanced Search</h1>
      <p>Cross-collection search with filters and sorting.</p>
      <p><i>Placeholder page — owner: Taimaa.</i></p>
      <!-- AI SLOT: A line under the search box. Keep this tag; the AI owner builds /ai/shopping-assistant. -->
      <app-ai-slot feature="shopping-assistant" label="Describe what you want in your own words" />
    </section>
  `,
})
export class AdvancedSearchPage {}
