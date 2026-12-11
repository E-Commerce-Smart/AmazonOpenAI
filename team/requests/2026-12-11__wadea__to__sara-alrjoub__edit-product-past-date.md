# Change request (URGENT: editing a product does not save: real bug, still open)

> **UPDATE 11 Dec, 16:30. The test is green again, but the bug is NOT fixed.**
> The spec fixture was moved to `availability.from: '2027-01-10'`, so the test passes. The page itself is unchanged: `availableFrom` still uses `futureDate`.
> I checked the real database: **all 33 products have an "Available from" date in the past**. So when a company presses Edit on ANY product and then Save,
> `futureDate` marks the form invalid, `save()` returns early and nothing is saved (only the generic "Complete every required field" line, far above the Save button).
> That is the "edit products doesn't save anything" bug that was reported. Please apply change 1 below. In the spec, add a test that edits a product whose
> `availability.from` is in the past (a fixed old date such as `'2020-01-01'`) and expects `update` to be called, so the green test stops hiding this bug.
> I checked every other form that uses `futureDate`: this is the only one that is filled from a saved record, so nothing else needs this change.

> *(older text below, from the morning)*

- **From:** `wadea`
- **To (owner of the file):** `sara-alrjoub`
- **Files you need changed:** `src/app/features/seller/pages/manage-products/manage-products.page.ts` and `manage-products.page.spec.ts`
- **What and why:** since **11 Dec** the test `ManageProductsPage > validates required rows, creates, edits, and reads the saved product back` fails on `dev`
  (`expected update to be called with 'product-1'`, 0 calls). That breaks `npm run verify` for **everybody**, because a failing test stops every push.
  I found the cause with a temporary debug line (removed again):
  `availableFrom` has the validator `futureDate` (`@core/validation`: the date must be today or later). The test product has
  `availability.from = '2026-12-10'`, and from 11 Dec on that is a past date, so the form is invalid (`{ pastDate: true }`) and `save()` returns before it calls `update`.
  - **This is also a real bug for users, not only a test problem.** Every product created yesterday or earlier has a past "Available from" date.
    When the company opens such a product with **Edit** and presses **Save**, the form stays invalid and nothing is saved. This is very likely the
    "edit products doesn't save anything" that was reported. The page shows the generic line "Complete every required field marked * ...".
- **Exact change wanted:**
  1. Only check "not in the past" when the date is NEW or was CHANGED. A saved past date must stay valid. Example, in `manage-products.page.ts`
     replace `futureDate` on `availableFrom` by a small validator that looks at the product being edited:
     ```ts
     // A date the product already has is fine, even when it is in the past. Only a new or changed date must be today or later.
     private readonly availableFromRule: ValidatorFn = (control) => {
       const savedDate = this.editingProduct()?.availability.from;
       return control.value === savedDate ? null : futureDate(control);
     };
     ```
     and use `validators: [Validators.required, this.availableFromRule]`. (Declare the validator before `form`, and call `this.form.controls.availableFrom.updateValueAndValidity()` at the end of `openEdit` after the form is filled.)
  2. In the spec, do not hard-code a date. Build the dates from today, for example `const today = new Date().toISOString().slice(0, 10);` and use `availability: { from: today, ... }` for a new product, and a fixed OLD date (`'2020-01-01'`) in a second test that edits a product with a past date and expects `update` to be called. That second test is the one that protects the bug above.
  3. Same check for `manage-services` / `manage-rentals` if they use `futureDate` on a field that is filled from a saved record.
- **Blocking?** yes for everybody's `npm run verify` until the test passes. Until then nobody can push without the failing test; please fix it today.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
