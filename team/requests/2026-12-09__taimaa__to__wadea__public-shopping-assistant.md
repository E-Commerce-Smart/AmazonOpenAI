# Change request

- **From:** taimaa
- **To (owner of the file):** wadea
- **Files you need changed:** `src/app/app.routes.ts`; `src/app/features/ai/shopping-assistant/**` if the page assumes an authenticated user
- **What and why:** The Home page button “Find what you need” opens AI Shopping Assistant (`/ai/shopping-assistant`), whose route currently requires login. Please make the assistant's browse-and-recommend flow usable by anonymous visitors so guests can describe what they need and see real published marketplace listings.
- **Exact change wanted:** Allow anonymous access to `/ai/shopping-assistant` for the read-only prompt, AI response, and published catalog results. Keep account-dependent actions (cart, saved items, event requirements, or personalization) behind login and show a clear sign-in prompt only when a visitor selects one of those actions. Preserve rate limits and existing AI key handling.
- **Blocking?** yes — Taimaa can continue using `/ai/equipment-recommendation` for the public no-login equipment planning flow meanwhile.
- **Status:** open
