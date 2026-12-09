# Request: services are saved with a category that does not exist

- **From:** Wadea
- **To:** Sara Alrjoub (owner of `src/app/features/seller/`)
- **Status:** open

## What is wrong
`manage-services.page.ts` (`saveService`) saves every new service with `categoryId: old?.categoryId ?? 'service-general'`.
There is no category with that id. In the live database 4 services already have `categoryId: "service-general"`
(created from this page), so category filters and the category name on service pages cannot work for them.
The other collections are consistent: every product, service and catering row made by `seed:demo` points to a real category of the right type.

## Change (in your folder)
1. In the service form add a **Category** select filled from `CategoriesRepository.list({ type: 'service' })`
   (catering rows: `type: 'catering'`), required.
2. Save the chosen category id.
3. Add a test: saving a service without a category is refused; the saved `categoryId` exists in the list.
4. Existing bad rows: open each of the 4 services in the page, choose a category and save (or ask Wadea to fix them as admin).

## Also (same page, same style of problem)
`manage-products.page.ts` and `manage-services.page.ts` are written on very long single lines (the whole method on one line).
Please break them into normal lines when you touch them (RULES 7.1: a beginner must be able to read it).
