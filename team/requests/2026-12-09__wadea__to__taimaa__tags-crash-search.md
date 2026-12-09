# Change request

- **From:** `wadea`
- **To (owner of the file):** `taimaa`
- **Files you need changed:**
  - `src/app/features/products/pages/advanced-search/advanced-search.page.ts` line 129
  - `src/app/features/ai/visual-search/visual-search.page.ts` line 96
  - `src/app/features/ai/equipment-recommendation/equipment-recommendation.page.ts` line 143
- **What and why:** all three call `item.tags.join(' ')`. The Realtime Database does not store an empty list, so a product saved without tags comes back with NO `tags` field (RULES §8: read list fields with `?? []`). There is such a product in our database now ("TEST - Event Chair"). Because of it:
  - Advanced Search shows "Search could not load the marketplace" for everybody (the error is thrown while building the list, not by the database).
  - Visual Search ends with "Visual search could not finish" after the AI answered.
  - Equipment Recommendation can fail the same way.
- **Exact change wanted:** replace `item.tags.join(' ')` with `(item.tags ?? []).join(' ')` in the three places. Please also check other list fields you read (`images`, `specifications`, ...) and add a small test with a product that has no `tags`.
- **Blocking?** yes for Advanced Search and Visual Search: they fail for the whole catalog while one product has no tags. Quick workaround meanwhile: add at least one tag to "TEST - Event Chair" in the seller product form.
- **Status:** open
