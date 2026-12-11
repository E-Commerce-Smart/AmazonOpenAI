# Change request

- **From:** `wadea`
- **To (owner of the file):** `sara-alrjoub`
- **Files you need changed:** `src/app/features/seller/pages/financial-reports/financial-reports.page.ts`
- **What and why:** The Financial Reports page has a button "Explain these numbers" (`<app-ai-slot feature="seller-assistant" label="Explain these numbers" />`). It opens the Seller Assistant, which asks for a product photo and writes a listing. No AI feature explains financial numbers, so the button leads to the wrong tool. Remove it.
- **Exact change wanted:**
  1. Delete the line `<app-ai-slot feature="seller-assistant" label="Explain these numbers" />` (line 47 today) and the empty wrapper around it, if there is one.
  2. Delete `import { AiSlot } from '@shared/ai-slot/ai-slot';` and remove `AiSlot` from the component `imports` (otherwise the build warns about an unused import).
  3. If a spec of the page checks the button, remove that check.
- **After your change:** nothing else. I already removed this slot from your task prompt (`team/prompts/sara-alrjoub.json`) and regenerated `TASKS.md`, so it is no longer asked of you.
- **Blocking?** no
- **Status:** open (delete this file when it is merged)
