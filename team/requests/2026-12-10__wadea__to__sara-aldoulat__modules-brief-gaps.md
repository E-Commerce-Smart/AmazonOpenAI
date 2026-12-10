# Change request

- **From:** `wadea`
- **To (owner of the file):** `sara-aldoulat`
- **Files you need changed:** only your own files: `src/app/features/advanced/rfq-bidding/**`, `src/app/features/advanced/supplier-score/**`, `src/app/features/advanced/post-event-analytics/**`
- **What and why:** I checked your three modules against the wording of the project brief (2026-12-10, code and data models only, not run with real data). The main flow of each works. These are the parts of the brief that are still missing, most important first.

## 1. Module #22 RFQ & Vendor Bidding — the brief says "review, compare, negotiate and select"
1. **Compare:** show the quotes of one request side by side (a table): company, total, valid until, terms, company rating (`company.rating.average`). Mark the lowest total and sort by price.
2. **Negotiate:** the `quotes` entity already has a message list `thread: [{ fromUserId, message, at }]`. Let the customer and the supplier write to each other on a quote (a small message box under the quote). Send one `notify()` to the other side per message (not to the author). Today the page does not use `thread` at all.
3. **Shortlist and withdraw:** the statuses `shortlisted` and `withdrawn` exist in the entity but have no button. Add "Shortlist" for the customer and "Withdraw my quote" for the supplier.
4. **Supplier access:** the page has a "View as: Customer / Supplier" switch and a list of ALL companies to bid as. A supplier must bid only as their own company: `AuthService.profile()` gives `role` and `companyId`. Show the supplier part only for roles `company` / `provider`, with `profile().companyId`, and remove the company list and the switch. (Browser checks are UX only, but this is the minimum.)
5. **Owner id:** the page saves `profile().uid` in `rfq.userId`, while orders and notifications use `profile().id`. Please confirm which one is stored in the database and use the same one everywhere, otherwise notifications to the request owner can go to the wrong person.

## 2. Module #29 Supplier Performance & Quality Score
- The brief lists **equipment condition**: it is not used. The `inventoryItems` entity has `condition` (new|good|fair|damaged|needs-repair) per unit; compute a condition score per company with `InventoryItemsRepository`.
- **Pricing clarity** shows `0%` when there is no data. Show "No data yet" instead of a zero that looks like a bad score.
- Add sorting by overall score and a link from each card to the company page (`/companies/<id>`).
- The stylesheet has fixed colours and the same rules repeated several times. Use the `--c-*` variables (`docs/design-system.md`) and delete the duplicates.

## 3. Module #30 Post-Event Analytics
- Missing from the brief: **booking efficiency** (share of the event's bookings and rentals that were confirmed / completed / on time vs cancelled or late) and **performance per supplier**. Calculate them from the event's own bookings, rentals and orders, inside your folder (do not import the supplier-score feature).
- A simple chart of planned vs actual budget (`chart.js` is installed) makes the report easier to read. Export as PDF with `jspdf` if the page does not have it yet.

## 4. Tests (RULES §18)
Modules #29 and #30 have no test file, and neither have pages #17, #19, #21, #22, #24 and #25. Please add tests for the loading, empty and error states and for every calculation above.

- **Exact change wanted:** the list above. No change to any file of another owner is needed. If you need a new field on `quotes`, edit `team/entities/quotes.json` yourself and run `npm run gen` (RULES §10).
- **Blocking?** no — each item is independent; do them one PR per module.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
