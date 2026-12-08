// Page #1   |   Owner: Taimaa   |   URL: /
// Navbar, global search, categories, featured products/companies, offers, AI section.
// Data used: categories, products, companies, siteContent, packages, reviews
// YOUR PROMPT: run  npm run task -- 1  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-home-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Home Page</h1>
      <p>Navbar, global search, categories, featured products/companies, offers, AI section.</p>
      <p><i>Placeholder page — owner: Taimaa.</i></p>
      <!-- AI SLOT: A highlighted section under the hero (title + short text + the slot button). Keep this tag; the AI owner builds /ai/shopping-assistant. -->
      <app-ai-slot feature="shopping-assistant" label="Tell us what you need and let AI find it" />
    </section>
  `,
})
export class HomePage {}
