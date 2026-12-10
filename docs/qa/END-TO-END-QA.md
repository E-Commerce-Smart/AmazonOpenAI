# End-to-end QA matrix (code-level baseline)

Source prompt: `End-to-End-QA` handoff dated 10 Dec 2026 (reference brief `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx`). The route hints in it came from another team, so each row maps to the equivalent screen in this project. The full 14-column table (steps, expected, actual, evidence, retest) is in `end-to-end-matrix.csv`.

## 1. Run record

| Item | Value |
|---|---|
| Repository / branch | `E-Commerce-Smart/AmazonOpenAI` · `wadea/qa-end-to-end-matrix` |
| Pinned SHA | `71f591b` (origin/dev at the start of the run) |
| Date / time / zone | 2026-12-10 · about 21:50 to 22:30 · JST (UTC+9) |
| Browser | Claude desktop in-app browser (Chromium), 1440x900 and 390x800 |
| API target | Firebase Realtime Database project `openai-68166` (shared by the whole team), read-only guest requests; dev server `http://localhost:4201` |
| Configuration | Mock payments; Stripe test mode wired but off (`stripeCheckoutApiUrl` = `REPLACE_ME`); AI through the dev proxy, **no model call made**; local mail server not used |
| Commands | `npm run verify` on the pinned SHA: ownership, generated files, conflict scan, build and tests all passed · **164 test files, 1623 tests passed** · build warning: initial bundle 677.85 kB against a 500 kB budget, plus soft style-size warnings |
| Not run | Anything that signs in, writes, pays or calls a model (see section 7) |

## 2. How to read the verdicts

- **Basis `S`** = read from the code, **`L`** = observed in the live app as a guest, **`S+L`** = both.
- **PASS** needs every step observed. Presence in the code never earns a PASS, so most rows stay **NOT RUN** and carry what the code shows.
- **PARTIAL / FAIL** are used when the code (or the live page) shows a required element is missing or wrong. A static FAIL says so and must be confirmed live.
- Severity: **P0** blocked checkout or booking, duplicated transactions, wrong paid totals or an unauthorized cross-account action; **P1** unresolved required feature or decision gap; **P2** partial or inconsistent; **P3** cosmetic or small.

## 3. Result counts (90 requirement rows)

| Verdict | Rows |
|---|---|
| PASS | 0 |
| PARTIAL | 25 |
| FAIL | 2 |
| BLOCKED | 0 |
| NOT RUN | 63 |
| APPROVED DEVIATION | 0 |

Severity of the rows with a finding: P0 1 · P1 3 · P2 20 · P3 9. Plus 20 variant, whole-brief and workflow rows below.

## 4. Defects, most severe first

| ID | Verdict | Sev | Owner | What is wrong |
|---|---|---|---|---|
| A22 | FAIL | P0 | Sara Aldoulat | Static: (1) the supplier view lets any signed-in user pick any company from a list and submit a quote as that company (cross-account action, browser-only check). (2) The customer cannot enter item lines: the page saves one line with quantity 1. (3) No side-by-side comparison, no revision or negotiation thread, no shortlist or w… |
| W4 | FAIL | P0 | Wadea | Static: the rental engine has daily and weekly pricing, overlap check, late fee, early-return refund and a status flow, but all of it runs in the browser. database.rules.json lets any signed-in user write addresses, carts, orders, payments, rentals, bookings, events, eventRequirements, favorites, inventoryItems, contracts, noti… |
| A31 | PARTIAL | P1 | Taimaa | Live: the new navbar pickers switch EN/AR (page turned right-to-left) and JOD to USD (1 JOD showed $1.41). Only 5 translation keys exist, rates are fixed sample numbers with no date or source, and about 89 places still print a fixed "JOD". Request file sent. |
| P03 | PARTIAL | P1 | Taimaa | Live: form has Name, Email, Subject, Message and 3 FAQ items. Contact details (phone, e-mail, address) are missing and the project holds no real ones (decision gap: the team must supply them). Messages are saved to contactMessages but no admin page reads them, so nobody can see a submission. Submit itself NOT RUN. |
| P42 | FAIL | P1 | Sara Alrjoub | Static (confirmed from code, not run live): an edit form starts with one blank Specifications row and one blank Photos row; they fail validation and save() returns with no message, so Save looks dead. Request file 2026-12-10__wadea__to__sara-alrjoub__product-save-empty-rows.md is open; the fix was not found on dev. |
| A23 | PARTIAL | P2 | Sara Alrjoub | Static: units, status, a QR code and a typed lookup exist. There is no camera scan although @zxing/browser is installed, and no barcode support. Request file sent. |
| A26 | PARTIAL | P2 | Alaa | Static: invites, role names, task assignment and a shared schedule exist. No internal communication (comments or messages). The roles only change what the page shows; the database does not enforce them. Request file sent (needs Raghad's events.comments field first). |
| A27 | PARTIAL | P2 | Raghad | Static: a table of events with budget, actual, remaining, tasks and requirements. Per-event suppliers, schedule and performance reports are missing. Request file sent. |
| A28 | PARTIAL | P2 | Wadea | Static: orders, payments, rentals, bookings, quotes, contracts, invites and approvals notify, and the reminder logic creates delivery, return and payment reminders (PRs merged). Missing: schedule changes and event milestones (events are Raghad's files), and nothing is sent for seller or admin status changes, reviews or replies.… |
| A29 | PARTIAL | P2 | Sara Aldoulat | Static: reviews and completion rates feed the score. Equipment condition and delivery punctuality are not scored, and a supplier with no data shows 0% instead of "No data yet". Request file sent. |
| A30 | PARTIAL | P2 | Sara Aldoulat | Static: planned vs actual budget and feedback exist. Booking efficiency, per-supplier performance and a budget chart are missing. Request file sent. |
| P01 | PARTIAL | P2 | Taimaa | Live: hero, categories, how it works, featured equipment, AI help, featured companies and reviews render, 13 images, none broken. Not seen live: venues, services, catering, packages and offers sections (they may be hidden when empty). No contact links on the page body. Browser tab title is "VenueKit / Event Equipment & Venues".… |
| P05 | PARTIAL | P2 | Taimaa | Live (demo-company-5, a venue company): only a "Products" heading shows. The page code has no venue or catering section, so a venue or catering company shows none of its listings. The kicker text still reads "VENUEKIT · SUPPLIER PROFILE". |
| P10 | PARTIAL | P2 | Taimaa | Static (advanced-search.page.html lines 49-52): the sort offers only "Name" and "Lowest price"; the brief asks for price, rating and popularity, and there is no rating filter. Also item.tags.join() is not guarded, so a product without tags can crash the results (found in the earlier audit). |
| P12 | PARTIAL | P2 | Wadea | Static: review, address, delivery, terms, total and confirm exist, and the service re-runs the rental check on submit. No event can be attached to a rental (eventId is not used under features/rentals). |
| P16 | PARTIAL | P2 | Sara Aldoulat | Live: 12 services; service types planning, decoration, photography, technical, transport, other. Data is inconsistent: categories "photography" and "Photography & Video" both exist, junk names ("aaaaaaa", an Arabic letter run, "Cooking", "Exercitationem quibu") and junk cities ("4444...", "fdjsdlkfs"). Venues and catering are s… |
| P18 | PARTIAL | P2 | Sara Aldoulat | Static: fields event, date, location, guests, package and notes exist. The availability check uses only the listing's blockedDates; unlike venue and catering it does not look at other customers' accepted bookings, so two customers can take the same day. |
| P31 | PARTIAL | P2 | Wadea | Static: summary, address, delivery and totals exist. The page has no event picker (eventId exists in checkout.logic.ts and the service only), so a purchase can be tied to an event only through a link that carries it. |
| P43 | PARTIAL | P2 | Sara Alrjoub | Static: accept, reject, deliver, return and status exist. No notify() call, so the customer is never told when a rental changes (task from the notifications guide, not done). |
| P46 | PARTIAL | P2 | Sara Alrjoub | Static: accept, reject, complete and status exist. No notify() call, so the customer is not told. |
| P48 | PARTIAL | P2 | Sara Alrjoub | Static: order and delivery status updates exist. No notify() call, so the customer is not told. |
| P49 | PARTIAL | P2 | Sara Alrjoub | Static: sales, rental, booking and order figures with a period range and export exist. The "Explain these numbers" button opens /ai/seller-assistant (a photo-to-listing tool), which cannot explain sales (team/prompts/sara-alrjoub.json told her to). The dashboard-home button has the same wrong target. |
| P57 | PARTIAL | P2 | Raghad | Static: lists orders and rentals with status and cancel. It does not use adminCancelChanges() from the rental engine (the only other mention is a comment in rental.model.ts), so an admin cancel may leave stock and rental data inconsistent. |
| W5 | PARTIAL | P2 | Sara Aldoulat | Live: venues, catering, planning, decoration, photography, technical (sound/lighting/setup) and transport all exist as listings or types. Venue shows capacity, amenities and terms; catering shows menu, minimum guests and price per person. Data quality is poor (duplicate categories, junk names and cities, see P16). Delivery outb… |
| A02 | PARTIAL | P3 | Eyad | Static: the file input accepts image/* only, so a video (named in the brief) cannot be uploaded. Before/after preview and product links exist. |
| A04 | PARTIAL | P3 | Alaa | Static: compares price, quantity, availability, delivery, rating and rental terms. No comparison of specifications was found. |
| A05 | PARTIAL | P3 | Eyad | Static: allocation, savings and an over-budget alert exist. The keyword scan finds no photography line and no explicit rent-instead-of-buy suggestion. |
| A06 | PARTIAL | P3 | Wadea | Static: search, options, prices, cart and requirement actions exist. No alternatives are offered (no code path for them). The thinking-token fix is on dev (enable_thinking present). |
| P02 | PARTIAL | P3 | Taimaa | Live: overview, two user types (organizers, suppliers) and an AI section render. No goals section found, buying is never mentioned, and only 2 of the 4 account types are described. |

Findings on rows still marked NOT RUN:

| ID | Sev | Owner | Note |
|---|---|---|---|
| P36 | P3 | Eyad | Live: Password, Face and Passkey tabs render; guest deep links are sent to login (variant P36.1 PASS). The page still says "Welcome back to Smart Event Platform" and "SMART EVENT" instead of VELORA. Real sign-in, passkey and face not run (no accounts, no devi… |
| P45 | P2 | Sara Alrjoub | Static: add, edit, delete, packages, price and availability exist. The editor still offers the legacy "service-general" category (earlier audit), which does not match the category list. |
| P51 | P3 | Raghad | Static: totals from users, companies, products, services, orders, rentals, bookings and payments. The admin pages use fixed colors that do not follow the VELORA palette (design pass pending). |
| P54 | P3 | Raghad | Static: search, filter, hide and delete exist; there is no edit. |
| A10 | P3 | Taimaa | Static: background and lighting handling exist. No visible notice about what the image service can do was found (earlier audit). |
| A14 | P2 | Alaa | Static: order status and page links exist (chat bubble now on every public page). The code mentions cancellation once and delivery twice and holds no policy text, so policy answers depend on the model; verify against real policy on a live run. |

## 5. Work per owner

**Wadea**: W4 (P0), A28 (P2), P12 (P2), P31 (P2), A06 (P3)

**Alaa**: A26 (P2), A04 (P3), A14 (P2)

**Eyad**: A02 (P3), A05 (P3), P36 (P3)

**Taimaa**: A31 (P1), P03 (P1), P01 (P2), P05 (P2), P10 (P2), P02 (P3), A10 (P3)

**Sara Aldoulat**: A22 (P0), A29 (P2), A30 (P2), P16 (P2), P18 (P2), W5 (P2)

**Sara Alrjoub**: P42 (P1), A23 (P2), P43 (P2), P46 (P2), P48 (P2), P49 (P2), P45 (P2)

**Raghad**: A27 (P2), P57 (P2), P51 (P3), P54 (P3)

## 6. The 90 rows

| ID | Brief item | Verdict | Basis | Role and route | Sev | Owner |
|---|---|---|---|---|---|---|
| P01 | Home Page | PARTIAL | S+L | guest · / | P2 | Taimaa |
| P02 | About Us | PARTIAL | S+L | guest · /about | P3 | Taimaa |
| P03 | Contact Us | PARTIAL | S+L | guest · /contact | P1 | Taimaa |
| P04 | Companies Listing | NOT RUN | S+L | guest · /companies |  | Taimaa |
| P05 | Company Profile | PARTIAL | S+L | guest · /companies/:id | P2 | Taimaa |
| P06 | Products Listing | NOT RUN | S+L | guest · /products |  | Taimaa |
| P07 | Product Details | NOT RUN | S | guest · /products/:id |  | Taimaa |
| P08 | Compare Products | NOT RUN | S | guest · /products/compare |  | Taimaa |
| P09 | Wishlist | NOT RUN | S | customer A and B · /products/wishlist |  | Taimaa |
| P10 | Advanced Search | PARTIAL | S | guest · /products/search | P2 | Taimaa |
| P11 | Rental Details | NOT RUN | S | customer A and B · /rentals/details/:productId |  | Wadea |
| P12 | Rental Checkout | PARTIAL | S | customer A and B · /rentals/checkout | P2 | Wadea |
| P13 | Rental Confirmation | NOT RUN | S | customer A and B · /rentals/confirmation/:id |  | Wadea |
| P14 | My Rentals | NOT RUN | S | customer A and B · /rentals |  | Wadea |
| P15 | Rental Order Details | NOT RUN | S | customer A and B · /rentals/:id |  | Wadea |
| P16 | Services Listing | PARTIAL | S+L | guest · /services | P2 | Sara Aldoulat |
| P17 | Service Details | NOT RUN | S+L | guest · /services/:id |  | Sara Aldoulat |
| P18 | Service Booking | PARTIAL | S | customer A and B · /services/:id/book | P2 | Sara Aldoulat |
| P19 | My Bookings | NOT RUN | S | customer A and B · /bookings |  | Sara Aldoulat |
| P20 | Venues Listing | NOT RUN | S+L | guest · /venues |  | Sara Aldoulat |
| P21 | Venue Details | NOT RUN | S+L | guest · /venues/:id |  | Sara Aldoulat |
| P22 | Venue Booking | NOT RUN | S | customer A and B · /venues/:id/book |  | Sara Aldoulat |
| P23 | Catering Listing | NOT RUN | S+L | guest · /catering |  | Sara Aldoulat |
| P24 | Catering Details | NOT RUN | S+L | guest · /catering/:id |  | Sara Aldoulat |
| P25 | Catering Booking | NOT RUN | S | customer A and B · /catering/:id/book |  | Sara Aldoulat |
| P26 | Create Event | NOT RUN | S | customer A and B · /events/new |  | Raghad |
| P27 | My Events | NOT RUN | S | customer A and B · /events |  | Raghad |
| P28 | Event Details | NOT RUN | S | customer A and B · /events/:id |  | Raghad |
| P29 | Event Requirements | NOT RUN | S | customer A and B · /events/:id/requirements |  | Raghad |
| P30 | Shopping Cart | NOT RUN | S | customer A and B · /shop/cart |  | Wadea |
| P31 | Checkout | PARTIAL | S | customer A and B · /shop/checkout | P2 | Wadea |
| P32 | Payment | NOT RUN | S | customer A and B · /shop/payment |  | Wadea |
| P33 | Order Confirmation | NOT RUN | S | customer A and B · /shop/confirmation/:id |  | Wadea |
| P34 | My Orders | NOT RUN | S | customer A and B · /shop/orders |  | Wadea |
| P35 | Order Details | NOT RUN | S | customer A and B · /shop/orders/:id |  | Wadea |
| P36 | Login | NOT RUN | S+L | guest · /auth/login | P3 | Eyad |
| P37 | Register | NOT RUN | S | guest · /auth/register |  | Eyad |
| P38 | My Profile | NOT RUN | S | customer A and B · /account/profile |  | Alaa |
| P39 | My Addresses | NOT RUN | S | customer A and B · /account/addresses |  | Alaa |
| P40 | My Reviews | NOT RUN | S | customer A and B · /account/reviews |  | Alaa |
| P41 | Dashboard Home | NOT RUN | S | approved company · /seller |  | Sara Alrjoub |
| P42 | Manage Products | FAIL | S | approved company · /seller/products | P1 | Sara Alrjoub |
| P43 | Manage Rentals | PARTIAL | S | approved company · /seller/rentals | P2 | Sara Alrjoub |
| P44 | Inventory Management | NOT RUN | S | approved company · /seller/inventory |  | Sara Alrjoub |
| P45 | Manage Services | NOT RUN | S | approved company · /seller/services | P2 | Sara Alrjoub |
| P46 | Manage Bookings | PARTIAL | S | approved company · /seller/bookings | P2 | Sara Alrjoub |
| P47 | Availability Calendar | NOT RUN | S | approved company · /seller/calendar |  | Sara Alrjoub |
| P48 | Manage Orders | PARTIAL | S | approved company · /seller/orders | P2 | Sara Alrjoub |
| P49 | Financial Reports | PARTIAL | S | approved company · /seller/reports | P2 | Sara Alrjoub |
| P50 | Company Profile Management | NOT RUN | S | approved company · /seller/profile |  | Sara Alrjoub |
| P51 | Admin Dashboard Home | NOT RUN | S | admin · /admin | P3 | Raghad |
| P52 | Manage Users | NOT RUN | S | admin · /admin |  | Alaa |
| P53 | Manage Companies | NOT RUN | S | admin · /admin |  | Alaa |
| P54 | Manage Products | NOT RUN | S | admin · /admin/products | P3 | Raghad |
| P55 | Manage Services & Venues | NOT RUN | S | admin · /admin/services-venues |  | Raghad |
| P56 | Manage Categories | NOT RUN | S | admin · /admin/categories |  | Raghad |
| P57 | Manage Orders & Rentals | PARTIAL | S | admin · /admin/orders-rentals | P2 | Raghad |
| P58 | Manage Bookings | NOT RUN | S | admin · /admin/bookings |  | Raghad |
| P59 | Reports & Analytics | NOT RUN | S | admin · /admin/reports |  | Raghad |
| A01 | AI Event Designer | NOT RUN | S | customer A and B · /ai/event-designer |  | Eyad |
| A02 | AI Room Scanner | PARTIAL | S | customer A and B · /ai/room-scanner | P3 | Eyad |
| A03 | AI Equipment Recommendation | NOT RUN | S | guest · /ai/equipment-recommendation |  | Taimaa |
| A04 | AI Smart Offer Comparison | PARTIAL | S | guest · /ai/offer-comparison | P3 | Alaa |
| A05 | AI Budget Planner | PARTIAL | S | customer A and B · /ai/budget-planner | P3 | Eyad |
| A06 | AI Shopping Assistant | PARTIAL | S | customer A and B · /ai/shopping-assistant | P3 | Wadea |
| A07 | AI Rental Advisor | NOT RUN | S | guest · /ai/rental-advisor |  | Wadea |
| A08 | AI Availability Assistant | NOT RUN | S | guest · /ai/availability-assistant |  | Wadea |
| A09 | AI Seller Assistant | NOT RUN | S | approved company · /ai/seller-assistant |  | Eyad |
| A10 | AI Product Image Enhancer | NOT RUN | S | approved company · /ai/image-enhancer | P3 | Taimaa |
| A11 | AI Equipment Condition Checker | NOT RUN | S | approved company · /ai/condition-checker |  | Eyad |
| A12 | AI Package Builder | NOT RUN | S | approved company · /ai/package-builder |  | Eyad |
| A13 | AI Event Schedule Generator | NOT RUN | S | customer A and B · /ai/schedule-generator |  | Eyad |
| A14 | AI Customer Support | NOT RUN | S | guest · /ai/customer-support | P2 | Alaa |
| A15 | AI Visual Product Search | NOT RUN | S | guest · /ai/visual-search |  | Taimaa |
| A16 | AI Event Feasibility Analyzer | NOT RUN | S | customer A and B · /ai/feasibility-analyzer |  | Alaa |
| A17 | AI Venue Layout Optimizer | NOT RUN | S | customer A and B · /ai/layout-optimizer |  | Eyad |
| A18 | AI Contract & Quote Analyzer | NOT RUN | S | customer A and B · /ai/quote-analyzer |  | Alaa |
| A19 | AI Dynamic Pricing Advisor | NOT RUN | S | approved company · /ai/pricing-advisor |  | Wadea |
| A20 | AI Risk & Contingency Planner | NOT RUN | S | customer A and B · /ai/risk-planner |  | Alaa |
| A21 | AI Sustainability Advisor | NOT RUN | S | customer A and B · /ai/sustainability-advisor |  | Alaa |
| A22 | RFQ & Vendor Bidding System | FAIL | S | customer A and B · /modules/rfq-bidding | P0 | Sara Aldoulat |
| A23 | Smart Inventory & Equipment Tracking | PARTIAL | S | approved company · /modules/inventory-tracking | P2 | Sara Alrjoub |
| A24 | Digital Contracts & Rental Deposits | NOT RUN | S | customer A and B · /modules/digital-contracts |  | Alaa |
| A25 | Event Management Dashboard | NOT RUN | S | customer A and B · /modules/event-dashboard |  | Raghad |
| A26 | Event Collaboration & Team Management | PARTIAL | S | customer A and B · /modules/event-collaboration | P2 | Alaa |
| A27 | Multi-Event Management | PARTIAL | S | customer A and B · /modules/multi-event | P2 | Raghad |
| A28 | Real-Time Notifications & Alerts | PARTIAL | S | customer A and B · /modules/notifications | P2 | Wadea |
| A29 | Supplier Performance & Quality Score | PARTIAL | S | guest · /modules/supplier-score | P2 | Sara Aldoulat |
| A30 | Post-Event Analytics & Performance Reports | PARTIAL | S | customer A and B · /modules/post-event-analytics | P2 | Sara Aldoulat |
| A31 | Multi-Language & Multi-Currency Support | PARTIAL | S+L | guest · /modules/language-currency | P1 | Taimaa |

What each row found is in section 4 and in the `Actual` column of the CSV.

### Variant and whole-brief rows

| ID | Verdict | Sev | Owner | Item | Result |
|---|---|---|---|---|---|
| P32.1 | APPROVED DEVIATION |  | Wadea | Payment through Stripe test mode | Decision owner: Wadea (tech lead), recorded in RULES.md section 8. Wired in PR #111; switched off while stripeCheckoutApiUrl is REPLACE_ME. Not run end to end: the Cloud Functions are not deployed and the JOD acceptance in a Stripe test account is unconfirmed. |
| P32.2 | APPROVED DEVIATION |  | Wadea | Card is the only payment method | Decision owner: Wadea (tech lead), source: request from Eyad (team/requests/2026-12-10__eyad__to__wadea__stripe-only-payment.md on branch eyad/stripe-only-request) and Wadea's approval in chat on 2026-12-10. Applied on branch wadea/stripe-only-payment (0fe23df), not merged when this row was written… |
| P36.1 | PASS |  | Eyad | Guest deep link goes to login with a return address | Observed 2026-12-10 on the dev server: /seller, /admin, /provider, /shop/orders, /shop/cart, /ai/seller-assistant and /ai/shopping-assistant each landed on /auth/login?returnUrl=<the typed route>. This covers the confirmed-route check only; role denial for a signed-in wrong role is NOT RUN. |
| P36.2 | NOT RUN |  | Eyad | Pending and suspended accounts | Static: a pending-approval notice exists on the login page. Needs the pending and suspended fixtures. |
| A32 | NOT RUN | P2 | Alaa | Aramex delivery (mock), added after the brief | Setup merged (module registered, optional orders.shipping field). The module is still empty; Wadea places the tags in checkout and order details after Alaa's PRs. Decision owner: Wadea. |
| W1 | NOT RUN |  | Wadea | Section 1-2 · Marketplace model | Static: orders carry an optional eventId and checkout creates one order per company, so IDs can be tracked across participants. Shop, rent and book with an optional event link is only partly possible (see P12, P31). |
| W2 | NOT RUN |  | Wadea | Section 3 · Roles | Static: customer, company, provider and admin exist (users.role) with separate areas and guards (guest redirect observed live, P36.1). The handoff mentions delivery accounts; this project has none and the brief lists four roles, so the delivery legs cannot be tested here. Decision owner: Wadea. The… |
| W3 | NOT RUN |  | Taimaa | Section 4 · Equipment categories | Live: the public product filter lists all 7 required families. Not checked: the company product editor, the category admin and representative published items per family. |
| W4 | FAIL | P0 | Wadea | Section 5 · Rental rules and server enforcement | Static: the rental engine has daily and weekly pricing, overlap check, late fee, early-return refund and a status flow, but all of it runs in the browser. database.rules.json lets any signed-in user write addresses, carts, orders, payments, rentals, bookings, events, eventRequirements, favorites, i… |
| W5 | PARTIAL | P2 | Sara Aldoulat | Section 6 · Service families | Live: venues, catering, planning, decoration, photography, technical (sound/lighting/setup) and transport all exist as listings or types. Venue shows capacity, amenities and terms; catering shows menu, minimum guests and price per person. Data quality is poor (duplicate categories, junk names and c… |
| W6 | NOT RUN |  | Wadea | Section 7 · Validation and reports | Static: reactive forms with validators on the booking, checkout and account forms. Per-field testing and the no-data, failed and partial report states for company, provider and admin were not run. |
| W7 | NOT RUN |  | Wadea | Section 8 · AI actionability | Static: all 21 AI features use AiGateway and real catalog ids where they search. No live model call was made in this run, so no feature is recorded as a genuine live success, and every simulated answer must be labelled as such. |

### Scripted workflows

| ID | Verdict | Workflow | Rows it covers |
|---|---|---|---|
| F1 | BLOCKED | RFQ · customer to suppliers to customer | A22, A18, A28 |
| F2 | BLOCKED | Purchase · customer to seller to customer/admin | P06-07, P28, P30-35, P48, P57 |
| F3 | BLOCKED | Rental · customer to supplier to delivery to customer/admin | P11-15, P28, P43-44, P47-48, A23-24 |
| F4 | BLOCKED | Services · customer to assigned provider to customer/admin | P16-25, P28, P45-47, P58 |
| F5 | BLOCKED | Event · customer to persisted event to collaborators | P26-29, A05, A13, A25-28, A30 |
| F6 | BLOCKED | Admin, public content and auth | P01-05, P36-40, P51-59 |
| F7 | BLOCKED | AI feature scripts (21 plus actionability) | A01-A21 |
| F8 | BLOCKED | Validation matrix across forms | every form row above |

## 7. What the live run still needs

1. **Accounts:** customer A and B, an approved company, an approved provider, admin, plus pending and suspended users (`npm run seed:accounts` was never run). Credentials stay in the git-ignored `demo-data/accounts.local.json` and never go into logs or screenshots.
2. **An isolated database** for every write, payment test and injected failure: a second Firebase project or the Realtime Database emulator. Today the only database is the shared team project, so a write test would change real team data.
3. **Delivery:** no delivery account role exists (not in the brief). The Aramex mock (A32) is unfinished.
4. **Devices and model:** passkey and face checks need a real device; the AI rows need a model key and a recorded model version.
5. **Order:** run F1 to F8 after the P0 and P1 fixes, then record the new SHA in the Retest column.

## 8. Retest log

| Date | Row | Result |
|---|---|---|
| 2026-12-10 | all | baseline recorded at 71f591b |
| 2026-12-10 | P11 | Finding withdrawn after a re-check (static) |
| 2026-12-10 | P12 | Fixed and merged in PR #116 (60cdd52); static re-check only, live retest NOT RUN |
| 2026-12-10 | P31 | Fixed and merged in PR #116 (60cdd52); static re-check only, live retest NOT RUN |
| 2026-12-10 | P32 | Changed on branch wadea/stripe-only-payment (0fe23df): card is the only method; live retest NOT RUN |
| 2026-12-10 | A06 | Fixed and merged in PR #116 (60cdd52); static re-check only, live retest NOT RUN |
