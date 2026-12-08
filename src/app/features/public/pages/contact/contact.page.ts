// Page #3   |   Owner: Taimaa   |   URL: /contact
// Contact form (validated) + FAQs.
// Data used: contactMessages, siteContent
// YOUR PROMPT: run  npm run task -- 3  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-contact-page',
  imports: [AiSlot],
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Contact Us</h1>
      <p>Contact form (validated) + FAQs.</p>
      <p><i>Placeholder page — owner: Taimaa.</i></p>
      <!-- AI SLOT: A card next to the form saying 'Need a quick answer? Ask our assistant'. Keep this tag; the AI owner builds /ai/customer-support. -->
      <app-ai-slot feature="customer-support" label="Ask our AI assistant" />
    </section>
  `,
})
export class ContactPage {}
