# Change request

- **From:** `alaa`
- **To (owner of the file):** `wadea`
- **Files you need changed:** `src/app/shared/layouts/public-layout.html` and `src/app/shared/layouts/public-layout.ts` (the layout that wraps the public pages)
- **What and why:** The AI Customer Support (#14) is now a floating chat bubble (a round button in the corner that opens a chat window). Today it only appears on its own page `/ai/customer-support`. To have the bubble on every page of the site, it has to be placed once in the layout, which is your file.
- **Exact change wanted:**
  1. In `public-layout.ts` import the component and add it to `imports`:
     ```ts
     import { CustomerSupportChatComponent } from '../../features/ai/customer-support/customer-support-chat.component';
     ```
  2. In `public-layout.html`, after `<main id="page-content" ...>`, add one line:
     ```html
     <app-customer-support-chat />
     ```
  The component is self-contained: it uses `AiGateway`, `AuthService` and the repositories, all already provided app-wide. It is `position: fixed` in the bottom corner, so it needs no styles in the layout. If a rule forbids `shared/` from importing a feature folder, please decide the allowed way (for example a lazy import) and tell me.
- **After your change:** I will remove the chat from `customer-support.page.ts`, so the support page does not show two bubbles. Please tell me when it is merged.
- **Blocking?** no — meanwhile the chat works on `/ai/customer-support` and the "Talk to a human" link goes to `/contact`.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
