# Request: "Write my listing" reloads the page instead of calling the AI

- **From:** Wadea
- **To:** Eyad (owner of `src/app/features/ai/seller-assistant/`)
- **Status:** open

## What happens
On `/ai/seller-assistant`, choose a photo and click "Write my listing": the page reloads and nothing else happens.

## Why
`seller-assistant.page.ts` has `<form (ngSubmit)="writeListing()" novalidate>` but the component `imports` has no `FormsModule` / `ReactiveFormsModule`. Without one of them Angular does not create the form directive, so `(ngSubmit)` never fires and the browser does a normal form submit (reload). The unit tests do not click the real form, so they did not catch it.

## Change (one line, in your file)
In `seller-assistant.page.ts` add `FormsModule` to the imports:

```ts
import { FormsModule } from '@angular/forms';
...
imports: [FormsModule, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PhotoFieldComponent, ListingFormComponent],
```

Add a test that submits the form (`form.dispatchEvent(new Event('submit'))`) and checks `gateway.runJson` was called.

## Checked
I scanned every page in `src/app`: this is the only one that uses `(ngSubmit)` without a forms module.

Note: the AI itself works (the seller prompt with a photo returns a valid listing in about 3 seconds once Wadea's "thinking off" fix is merged).
