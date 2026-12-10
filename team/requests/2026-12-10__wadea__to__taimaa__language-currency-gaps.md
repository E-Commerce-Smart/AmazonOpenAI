# Change request

- **From:** `wadea`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** only your own files: `src/app/core/i18n/**`, `src/app/features/advanced/language-currency/**`, and your pages in `features/public`, `features/companies`, `features/products`
- **What and why:** the brief for module #31 asks for multiple languages and currencies, localized pricing, currency conversion and language-specific user experiences. Today the module is very small: the I18nService has a switch for 5 currencies (fixed sample rates) and 2 languages, but only **5 translation keys** exist (hero, search, preview), so switching to Arabic changes almost nothing except the direction. The two switchers are used only on the module page.
- **Exact change wanted (most important first):**
  1. **Dictionary:** add the texts of your own pages (navigation words, buttons, page titles, empty and error messages of home, about, contact, companies, products, compare, wishlist, search) in English and Arabic in `src/app/core/i18n/i18n.service.ts` (or split it into files per area inside `core/i18n`). Use the `translate` pipe in those templates.
  2. **Money:** the `money` pipe is used on product pages. Make sure EVERY price on your pages uses it (a quick search for `JOD` in your templates finds the rest). The rates are fixed demo numbers: say so in one sentence on the module page ("Rates are approximate"), because real rates would need a server.
  3. **Arabic experience:** look at your pages with `dir="rtl"`; use logical CSS properties (`margin-inline-start`, `inset-inline-end`) so nothing is mirrored wrongly. The VELORA logo must never be mirrored.
  4. **How-to for the others:** about 89 places in other owners' pages print a fixed "JOD". Write a 10-line how-to in `src/app/core/i18n/README.md` (how to use `| money` and `| translate`). When it is merged, tell Wadea and he forwards it to the other owners; do not edit their files.
  5. **Tests (RULES §18):** the module has no test file, and neither have pages #2, #3, #4, #5, #8, #9 and #10. Test the conversion, the formatting and the language switch.
  - The place of the switchers in the header is the layout (Wadea's file); you do not need to do it.
- **Also:** your GitHub username is still a placeholder in `.github/CODEOWNERS` because `team/profiles/taimaa.json` does not exist. Run `npm run begin` (or `npm run onboard -- taimaa --name "Taimaa" --github <your real username> --level <level> --lang <en|ar>`) and commit that one file.
- **Blocking?** no.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
