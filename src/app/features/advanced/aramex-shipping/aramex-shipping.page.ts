// Module #32   |   Owner: Alaa   |   URL: /modules/aramex-shipping
// Mock Aramex delivery: price from city and weight, a fake tracking number (AWB) and tracking statuses. Provides the delivery choice and the shipment tracking components that checkout and order details place.
// Data used: orders
// YOUR PROMPT: run  npm run task -- aramex-shipping  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';

@Component({
  selector: 'app-aramex-shipping-page',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>Aramex Delivery (mock)</h1>
      <p>Mock Aramex delivery: price from city and weight, a fake tracking number (AWB) and tracking statuses. Provides the delivery choice and the shipment tracking components that checkout and order details place.</p>
      <p><i>Placeholder page — owner: Alaa.</i></p>

    </section>
  `,
})
export class AramexShippingPage {}
