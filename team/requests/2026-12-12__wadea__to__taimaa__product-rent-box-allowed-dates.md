# Change request

- **From:** `wadea`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** `src/app/features/products/pages/product-details/product-details.page.html` (rent box, around line 190), and maybe `product-details.page.ts` for one small helper.
- **What and why:** On Product Details the customer does not see the dates the company allows (`product.availability.from` / `to` / `blockedDates`). The date pickers accept any day after today, and when the chosen days fall outside the company's dates, the box only says "Choose an available date range and a valid quantity." with no reason. The customer guesses, gives up, or goes to the rental page and types the dates again. The Rental Details page (`/rentals/details/:id`, Wadea) now shows the allowed dates. It no longer asks for the dates a second time when they come from your "Rent now" link: it shows them with a "Change dates" button.
- **Exact change wanted:**
  1. Under the Pick-up / Return row, show the allowed dates:
     ```html
     <p class="muted">Available from {{ p.availability.from | date: 'mediumDate' }} to {{ p.availability.to | date: 'mediumDate' }}</p>
     ```
     (When `blockedDates` has future days, also list them: "Not available on: …".)
  2. Keep the pickers inside those dates:
     - Pick-up: `[min]` = the later of `today` and `p.availability.from`, `[max]="p.availability.to"`.
     - Return: `[min]` = pick-up or that same first day, `[max]` = the day after `p.availability.to` (the return day is not billed; `addDays` from `@core/rental-engine`).
  3. Optional, nicer: when the dates are outside, say why ("These dates are outside the company's rental dates.") instead of the general message.
- **Blocking?** no. The rental page already shows the allowed dates and checks them.
- **Status:** open
