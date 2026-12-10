# Change request

- **From:** `wadea`
- **To (owner of the file):** `sara-alrjoub`
- **Files you need changed:** `src/app/features/seller/pages/manage-products/manage-products.page.ts` (the same pattern is probably in `manage-services.page.ts`; please check it too)
- **What and why:** In "Edit product", the **Save product** button does nothing. The cause is in the code, not in Firebase:
  1. `resetForm()` (end of the file) always adds one **empty** Specifications row and one **empty** Photos row (`this.addSpecification(); this.addImage();`).
  2. `openEdit()` calls `resetForm()` and then adds the product's own rows, so an edited product starts with a blank first row.
  3. A spec row needs a label and a value (`Validators.required`), and a photo row needs an `https://` URL. The blank row is therefore invalid, so `this.form.invalid` is true.
  4. `save()` then runs `markAllAsTouched(); return;` and **shows no message**, because the spec and photo rows are not inside `<app-form-field>`, so no red error appears. The customer sees a button that "does nothing".
- **Exact change wanted:**
  1. In `openEdit()`, do not keep the blank starter rows. Right after `this.resetForm();` add:
     ```ts
     this.specifications.clear();
     this.images.clear();
     ```
     (the product's own rows are added right after it, so nothing is lost; `openCreate()` keeps the blank rows).
  2. In `save()`, drop blank rows before the validity check, so a half-empty row never blocks the save. Put this as the first line of `save()`:
     ```ts
     this.removeBlankRows();
     ```
     and add the small method:
     ```ts
     /** A row the person never filled in is not an error: it is removed. */
     private removeBlankRows(): void {
       for (let index = this.specifications.length - 1; index >= 0; index--) {
         const { label, value } = this.specifications.at(index).getRawValue();
         if (!label.trim() && !value.trim()) this.specifications.removeAt(index);
       }
       for (let index = this.images.length - 1; index >= 0; index--) {
         if (!this.images.at(index).value.trim()) this.images.removeAt(index);
       }
     }
     ```
  3. Never fail silently. When the form is still invalid after that, show a line near the Save button, for example: `this.saveError.set('Please fix the fields marked in red: every specification needs a label and a value, and every photo needs an https:// link.');` before the `return`.
  4. Add a test: edit a product that has 1 spec and 1 photo, click Save, and expect `productsRepository.update` to be called once.
- **After your change:** I will check it with a company account once the demo accounts exist. Please tell me when it is merged.
- **Blocking?** yes for company users: they cannot save an edited product.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
