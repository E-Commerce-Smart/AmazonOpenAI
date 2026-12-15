# Project map — where to find everything

Open files fast in VS Code with **Ctrl+P** and part of the file name (for example `auth.service`).
Search for any text with **Ctrl+Shift+F**.

## 1. How the app starts

| Question | File |
|---|---|
| Where does the app start? | `src/main.ts` → starts `App` with `appConfig` |
| The root component | `src/app/app.ts` (only shows `<router-outlet>`) |
| App-wide setup (router, HttpClient) | `src/app/app.config.ts` |
| Every URL of the app | `src/app/app.routes.ts` |
| Settings (Firebase config, MockAPI URL, AI provider) | `src/environments/environment.ts` |
| Global styles and colours | `src/styles.scss`, `src/styles/_tokens.scss` |
| Main HTML page | `src/index.html` |

## 2. The folder rule (remember this one sentence)

> **`core/`** = services used everywhere · **`data/`** = models + repositories · **`shared/`** = reusable UI and layouts · **`features/`** = the pages, one folder per area.

```
src/app/
  core/       services used everywhere (auth, AI, email, payments, rental maths, ...)
  data/       models/ (interfaces) + repositories/ (read/write one collection)
  shared/     layouts (header, footer, sidebar), UI kit, guards, ai-slot
  features/   pages: features/<area>/pages/<page-name>/<page-name>.page.ts
```

Inside a feature folder the layout is always the same:

```
features/shop/
  shop.routes.ts        the URLs of this area (lazy loaded from app.routes.ts)
  pages/                one folder per page  (*.page.ts + .html + .scss + .spec.ts)
  components/           small pieces used only by this area
  services/             logic and data work for this area (*.service.ts, *.logic.ts)
```

## 3. "Where is the service for …?"

### Services used by the whole app (`src/app/core/`)

| Topic | Service / file |
|---|---|
| Login, register, logout, current user, role | `core/auth/auth.service.ts` (`AuthService`) |
| Route protection (guards) | `core/auth/guards.ts` (`authGuard`, `roleGuard`) |
| Talking to Firebase Auth | `core/auth/firebase-auth.api.ts` |
| Fingerprint / Face ID (passkeys) | `core/auth/webauthn.api.ts`, `core/auth/passkey-records.ts` |
| Camera face unlock | `core/auth/face-unlock.service.ts` |
| Reading/writing data (base of every repository) | `core/data-access/mock-api.repository.ts` |
| Data kept in Firebase instead of MockAPI | `core/data-access/firebase-collection.ts` |
| Firebase setup / Realtime Database | `core/firebase/firebase.service.ts`, `core/firebase/realtime-db.service.ts` |
| AI (one entry point for all AI features) | `core/ai/ai-gateway.service.ts` (`AiGateway`) |
| Real AI model / fake AI | `core/ai/nvidia-ai.provider.ts` / `core/ai/mock-ai.provider.ts` |
| Sending e-mails | `core/email/email.service.ts` (`EmailService`) |
| Card payment (Stripe test mode) | `core/stripe/stripe.service.ts` |
| Notifications (bell + list) | `core/notifications/notification.service.ts` |
| Cart badge count | `core/cart/cart-count.service.ts` |
| Rental dates, availability, price | `core/rental-engine/rental-engine.ts`, `rental-rules.ts` |
| Language (EN/AR) and currency | `core/i18n/i18n.service.ts` |
| Pipes | `core/i18n/translate.pipe.ts`, `core/i18n/money.pipe.ts` |
| Custom form validators | `core/validation/validators.ts` (`futureDate`, `dateRange`, `quantity`, `phone`) |

### Services inside the features

| Topic | Service |
|---|---|
| Shopping cart | `features/shop/services/shop-cart.service.ts` |
| Checkout (creates the orders) | `features/shop/services/shop-checkout.service.ts` |
| Payment | `features/shop/services/shop-payment.service.ts` |
| Rental cart / rental checkout | `features/rentals/services/rental-cart.service.ts`, `rental-checkout.service.ts` |
| Add to cart from a product page | `features/products/services/product-cart.service.ts` |
| Compare products | `features/products/services/comparison.service.ts` |
| Wishlist for guests | `features/products/services/guest-wishlist.service.ts` |
| Event notifications / reminders | `features/events/services/event-notifications.service.ts`, `features/advanced/event-dashboard/event-reminders.service.ts` |
| Admin status notifications | `features/admin/services/admin-status-notifications.service.ts` |
| Contracts notifications | `features/advanced/digital-contracts/contract-notifier.service.ts` |
| Aramex delivery (mock) | `features/advanced/aramex-shipping/aramex-carrier.service.ts` |
| Each AI feature | `features/ai/<name>/<name>.service.ts` (+ `<name>.prompt.ts` for the prompt) |

List them all yourself: search files for `.service.ts` (Ctrl+P → `.service.ts`).

## 4. "Where is the page for …?"

| Area (URL) | Folder |
|---|---|
| Home, About, Contact (`/`, `/about`, `/contact`) | `features/public/` |
| Products list, details, compare, wishlist, search (`/products/...`) | `features/products/` |
| Companies list and profile (`/companies`) | `features/companies/` |
| Cart, checkout, payment, orders (`/shop/...`) | `features/shop/` |
| Rentals (`/rentals/...`) | `features/rentals/` |
| Services, venues, catering (`/services`, `/venues`, `/catering`) | `features/services/`, `venues/`, `catering/` |
| My bookings (`/bookings`) | `features/bookings/` |
| Events (`/events/...`) | `features/events/` |
| Login, Register (`/auth/login`, `/auth/register`) | `features/auth/` |
| My profile, addresses, reviews (`/account/...`) | `features/account/` |
| Company (seller) dashboard (`/seller/...`) | `features/seller/` |
| Service provider dashboard (`/provider/...`) | `features/provider/` |
| Admin (`/admin/...`) | `features/admin/`, `admin-users/`, `admin-companies/`, `admin-moderation/` |
| My dashboard (`/dashboard`) | `features/dashboard/` |
| AI tools list (`/ai`) | `features/ai-hub/` |
| The 21 AI features (`/ai/<name>`) | `features/ai/<name>/` |
| Bigger modules: contracts, RFQ, notifications, inventory + QR, ... (`/modules/<name>`) | `features/advanced/<name>/` |

Trick: take the URL from the browser, then open the `*.routes.ts` of that area. It tells you which page file it loads.

## 5. "Where is the data?"

| Question | Where |
|---|---|
| Shape of an object (interface), e.g. `Order`, `Product` | `src/app/data/models/order.model.ts`, `product.model.ts`, ... |
| Reading/writing a collection | `src/app/data/repositories/orders.repository.ts`, ... |
| The methods every repository has | `list()`, `get(id)`, `create()`, `update(id, changes)`, `delete(id)` in `core/data-access/mock-api.repository.ts` |
| Which data is in Firebase vs MockAPI | `FIREBASE_COLLECTIONS` in `core/data-access/mock-api.repository.ts` |
| Firebase security rules | `database.rules.json` |
| Sample data | `mock-data/*.json`, `demo-data/` |

How a page loads data (the same pattern everywhere):

```ts
private readonly ordersRepository = inject(OrdersRepository);   // dependency injection
readonly orders = signal<Order[]>([]);                           // state
readonly isLoading = signal(true);

ngOnInit() {
  this.ordersRepository.list({ userId }).subscribe({            // Observable → HTTP / Firebase
    next: (rows) => { this.orders.set(rows); this.isLoading.set(false); },
    error: () => { this.errorMessage.set('Could not load'); this.isLoading.set(false); },
  });
}
```

## 6. Angular concepts → an example to show

| Concept | Show this |
|---|---|
| Standalone component | any `*.page.ts`, e.g. `features/shop/pages/shopping-cart/shopping-cart.page.ts` |
| Signals / computed | same file: `signal(...)`, `computed(...)` |
| Dependency injection (`inject()`) | same file: `inject(ShopCartService)`, `inject(AuthService)` |
| Routing + lazy loading | `app.routes.ts` (`loadChildren`) and `features/shop/shop.routes.ts` (`loadComponent`) |
| Route parameter (`:id`) | `features/shop/shop.routes.ts` → `orders/:id` → `order-details.page.ts` |
| Guards | `core/auth/guards.ts`, used in `app.routes.ts` and `shop.routes.ts` (`canActivate`) |
| Reactive forms + validation | `features/auth/pages/register/register.page.ts` (`FormControl`, `Validators`) |
| Custom validators | `core/validation/validators.ts` |
| Custom pipes | `core/i18n/money.pipe.ts`, `core/i18n/translate.pipe.ts` |
| HTTP calls | `core/data-access/mock-api.repository.ts` (`HttpClient`) |
| Interfaces / models | `src/app/data/models/` |
| Reusable UI components | `src/app/shared/ui/` (loading, empty, error states, table, pagination, ...); live demo at `/ui-kit` |
| Layouts (header, footer, sidebar) | `src/app/shared/layouts/` (`public-layout.ts`, `dashboard-layout.ts`) |
| Control flow `@if` / `@for` | any `*.page.html` |
| Unit tests | the `*.spec.ts` next to each file; run `npm test` |
| Server code (e-mail, Stripe) | `functions/src/` |

## 7. Commands

| Command | What it does |
|---|---|
| `npm start` | runs the site on http://localhost:4200 |
| `npm test` | runs all unit tests |
| `npm run build` | production build into `dist/` |
