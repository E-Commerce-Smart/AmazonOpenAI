# VELORA — Smart Event Planning & E-Commerce Marketplace

An Angular web app where people plan events and buy, rent or book what they need: equipment, services, venues and catering. Companies sell and rent their items, and admins approve and manage everything. Some pages have AI helpers.

**Built with:** Angular 22 (standalone components, signals) · Firebase (login, and the Realtime Database for users, orders, rentals and payments) · MockAPI (the rest of the data) · Stripe in test mode (card payments).

## Run it

You need Node.js 22 or newer.

```powershell
npm install
npm start
```

Then open http://localhost:4200.

Optional, for the extra features:

- **AI features:** copy `.env.example` to `.env` and put your AI key in it. `npm start` reads it through the dev proxy (`proxy.conf.mjs`), so the key never reaches the browser.
- **E-mails while developing:** `node scripts/mail-server.mjs` (see [docs/LOCAL-EMAIL.md](docs/LOCAL-EMAIL.md)).
- **Card payments (Stripe test mode):** see [src/app/core/stripe/README.md](src/app/core/stripe/README.md).

## Useful commands

| Command | What it does |
|---|---|
| `npm start` | Runs the app on http://localhost:4200 and reloads when you save. |
| `npm test` | Runs the unit tests (Vitest). |
| `npm run build` | Builds the app for production into `dist/`. |
| `npm run seed:mockapi` | Copies sample data into MockAPI. |
| `npm run seed:demo` | Adds demo data to Firebase. |
| `npm run seed:accounts` | Creates the demo login accounts. |

## How the code is organised

```
src/app/
  app.routes.ts          every page of the app (each feature loads its own pages)
  core/                  services used everywhere
    ai/                  AiGateway: the one place that talks to the AI model
    auth/                login, register, roles, route guards, fingerprint / Face ID
    data-access/         the base repository that reads and writes MockAPI or Firebase
    email/               sends e-mails through the server function
    i18n/                English / Arabic and currency
    rental-engine/       rental dates, availability and prices
    stripe/              card payment with Stripe (test mode)
  data/
    models/              the TypeScript shape of every collection (Order, Product, ...)
    repositories/        one repository per collection: list, get, create, update, delete
  shared/                layouts, the menu, and the UI kit (buttons, states, ...): see shared/README.md
  features/<name>/       one folder per area: pages/, components/, services/, <name>.routes.ts
  features/ai/<name>/    the AI features (one folder each)
  features/advanced/     the bigger modules (contracts, RFQ, notifications, ...)
functions/               server code: e-mail and Stripe
mock-data/               one sample JSON file per collection
scripts/                 seed scripts and the local mail server
docs/                    Firebase setup, local e-mail, design system
```

### How a page gets its data

A page never calls a server directly. It asks a **repository**:

```ts
private readonly orders = inject(OrdersRepository);

this.orders.list({ userId }).subscribe((orders) => this.orders.set(orders));
```

The repository decides where the data lives (see `FIREBASE_COLLECTIONS` in `src/app/core/data-access/mock-api.repository.ts`):

- **Firebase Realtime Database:** `users`, `orders`, `rentals`, `payments`, `aiRuns`, `notifications`, `reviews`.
- **MockAPI:** every other collection (products, companies, events, ...).

### A few simple conventions

- Ids are strings, dates are ISO text (`2026-12-13`), and money is a plain number in JOD.
- Every page shows a loading, an empty and an error state (`<app-data-state>` from `@shared/ui`).
- Path shortcuts: `@core/...`, `@data/...`, `@shared/...`, `@env/...`.
- Payments are a mock by default. Stripe runs in **test mode only**, and card numbers never touch our code.
- Secrets (AI key, Stripe secret key, SMTP password) live only in `.env` or as server secrets, never in the code.
